//! Wikidata official websites (P856) of the item whose label equals the company
//! name EXACTLY (English or German). The reverse of the people query: here the
//! name is known and the site is not, so a name shared by several items is
//! ambiguous and gives nothing, unless they all point at one domain. Items typed
//! as clearly-not-a-company (a TV series, a person ...) are dropped first.
//! Company facts only (ADR-011).

use std::collections::BTreeSet;

use reqwest::Url;
use serde::Deserialize;

use super::{qid, shared_host, ENDPOINT};
use crate::company_contacts::lookup::sources::{
    ambiguous, failure, fetch_json_within, get, FetchError, SLOW_REQUEST_TIMEOUT,
};
use crate::company_contacts::lookup::{registrable_domain_of, LookupWarning, LookupWarningCode};

/// Longest name asked about; it is interpolated into SPARQL.
const MAX_NAME_CHARS: usize = 100;

#[derive(Deserialize)]
struct Response {
    results: Bindings,
}

#[derive(Deserialize)]
struct Bindings {
    #[serde(default)]
    bindings: Vec<Row>,
}

#[derive(Deserialize)]
struct Cell {
    value: String,
}

#[derive(Deserialize)]
struct Row {
    item: Cell,
    site: Cell,
    /// Space-separated Q-ids of the item's direct `instance of` classes.
    #[serde(default)]
    types: Option<Cell>,
}

/// Direct `instance of` classes that are never a company. A server-side filter
/// timed out on live Wikidata (4-17 s), so the types are fetched and checked
/// here. An item with no types is kept.
const NOT_A_COMPANY: &[&str] = &[
    "Q5",       // human
    "Q5398426", // television series
    "Q11424",   // film
    "Q482994",  // album
    "Q7889",    // video game
    "Q134556",  // single / song
    "Q7725634", // literary work
    "Q571",     // book
    "Q4167410", // Wikimedia disambiguation page
    "Q95074",   // fictional character
    "Q484170",  // commune of France
    "Q515",     // city
    "Q486972",  // human settlement
    "Q16521",   // taxon
    "Q11344",   // chemical element
    "Q634",     // planet
    "Q9143",    // programming language
];

fn is_company_like(row: &Row) -> bool {
    row.types.as_ref().is_none_or(|t| {
        !t.value
            .split_whitespace()
            .any(|q| NOT_A_COMPANY.contains(&q))
    })
}

/// The name as a SPARQL string literal body, or `None` when it must not be sent.
fn literal(name: &str) -> Option<String> {
    let name = name.trim();
    let n = name.chars().count();
    if n == 0 || n > MAX_NAME_CHARS || name.chars().any(char::is_control) {
        return None;
    }
    Some(name.replace('\\', "\\\\").replace('"', "\\\""))
}

/// Row cap of the query; a response this long may have cut off another item.
const ROW_LIMIT: usize = 50;

/// Flat item/site rows with each item's direct types; `map` filters in Rust.
// ponytail: a DISTINCT-item subquery timed out on live Wikidata (>60 s); a saturated response is
// treated as ambiguous in `map`.
fn query(literal: &str) -> String {
    format!(
        "SELECT ?item ?site (GROUP_CONCAT(DISTINCT STRAFTER(STR(?t), 'entity/'); separator=' ') AS ?types) \
         WHERE {{ VALUES ?label {{ \"{literal}\"@en \"{literal}\"@de }} \
         ?item rdfs:label ?label ; wdt:P856 ?site . OPTIONAL {{ ?item wdt:P31 ?t }} }} \
         GROUP BY ?item ?site LIMIT {ROW_LIMIT}"
    )
}

/// `https://host` of an http(s) site that is not a social or hosting page.
fn origin(site: &str) -> Option<(String, String)> {
    let url = Url::parse(site).ok()?;
    if !matches!(url.scheme(), "http" | "https") {
        return None;
    }
    let origin = format!("{}://{}", url.scheme(), url.host_str()?);
    let domain = registrable_domain_of(&origin)?;
    (!shared_host(&domain)).then_some((domain, origin))
}

/// One site per registrable domain. Several company-like items are ambiguous
/// (also when one has no usable http, non-social site) unless every one of them
/// points at the same registrable domain.
fn map(resp: Response) -> (Vec<String>, Vec<LookupWarning>) {
    if resp.results.bindings.len() >= ROW_LIMIT {
        return (Vec::new(), vec![ambiguous("Wikidata")]);
    }
    let rows: Vec<&Row> = resp
        .results
        .bindings
        .iter()
        .filter(|r| is_company_like(r))
        .collect();
    let items: BTreeSet<&str> = rows.iter().filter_map(|r| qid(&r.item.value)).collect();
    let usable: Vec<(&str, String, String)> = rows
        .iter()
        .filter_map(|r| {
            let (domain, origin) = origin(&r.site.value)?;
            Some((qid(&r.item.value)?, domain, origin))
        })
        .collect();
    let domains: BTreeSet<&str> = usable.iter().map(|(_, d, _)| d.as_str()).collect();
    let every_item_has_a_site = items.iter().all(|i| usable.iter().any(|(q, _, _)| q == i));
    if items.len() > 1 && !(domains.len() == 1 && every_item_has_a_site) {
        return (Vec::new(), vec![ambiguous("Wikidata")]);
    }
    let mut seen = BTreeSet::new();
    let sites = usable
        .into_iter()
        .filter(|(_, domain, _)| seen.insert(domain.clone()))
        .map(|(_, _, origin)| origin)
        .collect();
    (sites, Vec::new())
}

/// Official sites for a company name; never fails (a problem is a warning).
pub(crate) async fn lookup(name: &str) -> (Vec<String>, Vec<LookupWarning>) {
    let Some(literal) = literal(name) else {
        return (Vec::new(), Vec::new());
    };
    let q = query(&literal);
    let req = get(ENDPOINT)
        .header(reqwest::header::ACCEPT, "application/sparql-results+json")
        .query(&[("format", "json"), ("query", q.as_str())]);
    match fetch_json_within::<Response>(req, SLOW_REQUEST_TIMEOUT).await {
        Ok(resp) => map(resp),
        Err(FetchError::Status(403 | 429)) => (
            Vec::new(),
            vec![LookupWarning::new(LookupWarningCode::RateLimited).source("Wikidata")],
        ),
        Err(e) => (Vec::new(), vec![failure("Wikidata", &e)]),
    }
}

#[cfg(test)]
mod tests;
