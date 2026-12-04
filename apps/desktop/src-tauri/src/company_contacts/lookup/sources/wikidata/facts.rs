//! Wikidata company facts (founding year, employees, industry, parent
//! organisation) of the one item whose official website (P856) is the
//! company's registrable domain. A second request next to the people query:
//! folding the optional facts into that query would multiply its rows.

use std::collections::BTreeSet;

use serde::Deserialize;

use super::{qid, safe_domain, shared_host, site_values, ENDPOINT};
use crate::company_contacts::lookup::sources::{
    ambiguous, clean, failure, fetch_json_within, get, FetchError, SLOW_REQUEST_TIMEOUT,
};
use crate::company_contacts::lookup::{LookupWarning, LookupWarningCode};

const MAX_INDUSTRIES: usize = 5;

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
    inception: Option<Cell>,
    employees: Option<Cell>,
    #[serde(rename = "industryLabel")]
    industry: Option<Cell>,
    #[serde(rename = "parentLabel")]
    parent: Option<Cell>,
}

/// What Wikidata knows about the company; every field is optional.
#[derive(Debug, Default, Clone, PartialEq, Eq)]
pub(crate) struct WikidataFacts {
    pub item_url: String,
    pub founded_year: Option<u32>,
    pub employees: Option<u64>,
    pub industries: Vec<String>,
    pub parent: Option<String>,
}

/// Distinct items taken BEFORE the facts are joined, so a second item cannot be
/// pushed past the row limit by the first one's industry/parent rows.
const MAX_ITEMS: u32 = 10;
const MAX_ROWS: u32 = 500;

fn query(domain: &str) -> String {
    format!(
        "SELECT ?item ?inception ?employees ?industryLabel ?parentLabel WHERE {{ \
         {{ SELECT DISTINCT ?item WHERE {{ {} ?item wdt:P856 ?site }} LIMIT {MAX_ITEMS} }} \
         OPTIONAL {{ ?item wdt:P571 ?inception }} OPTIONAL {{ ?item wdt:P1128 ?employees }} \
         OPTIONAL {{ ?item wdt:P452 ?industry }} OPTIONAL {{ ?item wdt:P749 ?parent }} \
         SERVICE wikibase:label {{ bd:serviceParam wikibase:language \"en\". }} }} LIMIT {MAX_ROWS}",
        site_values(domain)
    )
}

/// `1972` from `1972-04-01T00:00:00Z`; BCE or malformed dates are dropped.
fn year(v: &str) -> Option<u32> {
    v.get(..4)?.parse().ok().filter(|y| *y >= 1000)
}

/// A headcount: a positive, sane number (Wikidata decimals may be `1.0E5`).
fn headcount(v: &str) -> Option<u64> {
    let n: f64 = v.trim().parse().ok()?;
    (n.is_finite() && (1.0..1e8).contains(&n)).then_some(n as u64)
}

/// An entity label; an unlabelled entity comes back as its bare Q-id.
fn label(c: &Option<Cell>) -> Option<String> {
    let c = c.as_ref()?;
    let l = clean(&c.value);
    (!l.is_empty() && qid(&l).is_none()).then_some(l)
}

fn has_facts(r: &Row) -> bool {
    r.inception.is_some() || r.employees.is_some() || r.industry.is_some() || r.parent.is_some()
}

fn map(resp: Response) -> (Option<WikidataFacts>, Vec<LookupWarning>) {
    let rows = resp.results.bindings;
    let items: BTreeSet<&str> = rows
        .iter()
        .filter(|r| has_facts(r))
        .filter_map(|r| qid(&r.item.value))
        .collect();
    let item = match items.len() {
        0 => return (None, Vec::new()),
        1 => *items.first().expect("one item"),
        _ => return (None, vec![ambiguous("Wikidata")]),
    };
    let mine = || {
        rows.iter()
            .filter(move |r| qid(&r.item.value) == Some(item))
    };
    let industries: BTreeSet<String> = mine().filter_map(|r| label(&r.industry)).collect();
    let facts = WikidataFacts {
        item_url: format!("https://www.wikidata.org/wiki/{item}"),
        founded_year: mine()
            .filter_map(|r| year(&r.inception.as_ref()?.value))
            .min(),
        employees: mine()
            .filter_map(|r| headcount(&r.employees.as_ref()?.value))
            .max(),
        industries: industries.into_iter().take(MAX_INDUSTRIES).collect(),
        parent: mine().find_map(|r| label(&r.parent)),
    };
    (Some(facts), Vec::new())
}

/// Facts for `domain`; never fails (a problem is a warning).
pub(crate) async fn lookup(domain: &str) -> (Option<WikidataFacts>, Vec<LookupWarning>) {
    let Some(domain) = safe_domain(domain).filter(|d| !shared_host(d)) else {
        return (None, Vec::new());
    };
    let q = query(domain);
    let req = get(ENDPOINT)
        .header(reqwest::header::ACCEPT, "application/sparql-results+json")
        .query(&[("format", "json"), ("query", q.as_str())]);
    match fetch_json_within::<Response>(req, SLOW_REQUEST_TIMEOUT).await {
        Ok(resp) => map(resp),
        Err(FetchError::Status(403 | 429)) => (
            None,
            vec![LookupWarning::new(LookupWarningCode::RateLimited).source("Wikidata")],
        ),
        Err(e) => (None, vec![failure("Wikidata", &e)]),
    }
}

#[cfg(test)]
mod tests;
