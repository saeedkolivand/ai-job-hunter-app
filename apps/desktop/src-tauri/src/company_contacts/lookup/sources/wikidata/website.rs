//! Wikidata official websites (P856) of the item whose label equals the company
//! name EXACTLY (English or German). The reverse of the people query: here the
//! name is known and the site is not, so a name shared by several items is
//! ambiguous and gives nothing. Company facts only (ADR-011).

use std::collections::BTreeSet;

use reqwest::Url;
use serde::Deserialize;

use super::{qid, shared_host, ENDPOINT};
use crate::company_contacts::lookup::sources::{ambiguous, failure, fetch_json, get, FetchError};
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

/// Flat item/site rows; `map` counts distinct items over every row before filtering.
// ponytail: a DISTINCT-item subquery timed out on live Wikidata (>60 s); one item with 50+
// sites could still hide a second, which no real company has.
fn query(literal: &str) -> String {
    format!(
        "SELECT DISTINCT ?item ?site WHERE {{ VALUES ?label {{ \"{literal}\"@en \"{literal}\"@de }} \
         ?item rdfs:label ?label ; wdt:P856 ?site . }} LIMIT 50"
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

/// One site per registrable domain, from the single matching item; two items
/// with a website are ambiguous even when one of them has no usable (http,
/// non-social) site.
fn map(resp: Response) -> (Vec<String>, Vec<LookupWarning>) {
    let rows = &resp.results.bindings;
    let items: BTreeSet<&str> = rows.iter().filter_map(|r| qid(&r.item.value)).collect();
    if items.len() > 1 {
        return (Vec::new(), vec![ambiguous("Wikidata")]);
    }
    let mut seen = BTreeSet::new();
    let sites = rows
        .iter()
        .filter_map(|r| origin(&r.site.value))
        .filter(|(domain, _)| seen.insert(domain.clone()))
        .map(|(_, origin)| origin)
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
    match fetch_json::<Response>(req).await {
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
