//! Wikidata: the CEO / director / chairperson of the one item whose official
//! website (P856) is the company's registrable domain. Any country.

use serde::Deserialize;

use super::{ambiguous, failure, fetch_json_within, get, person, Found, SLOW_REQUEST_TIMEOUT};
use crate::company_contacts::lookup::extract::ContactSource;

mod facts;
mod website;
pub(crate) use facts::lookup as lookup_facts;
pub(crate) use website::lookup as lookup_official_sites;

const ENDPOINT: &str = "https://query.wikidata.org/sparql";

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
struct Row {
    item: Value,
    prop: Value,
    #[serde(rename = "personLabel")]
    person_label: Value,
}

#[derive(Deserialize)]
struct Value {
    value: String,
}

/// `Some(domain)` only for plain hostnames: the value is interpolated into
/// SPARQL, so nothing outside `[a-z0-9.-]` may ever reach the query.
pub(super) fn safe_domain(domain: &str) -> Option<&str> {
    let ok = !domain.is_empty()
        && domain.len() <= 253
        && domain.contains('.')
        // A TLD has a letter: this keeps IP literals (127.0.0.1) off the network.
        && domain.rsplit('.').next().is_some_and(|t| t.bytes().any(|b| b.is_ascii_lowercase()))
        && !domain.starts_with(['.', '-'])
        && domain
            .bytes()
            .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'.' || b == b'-');
    ok.then_some(domain)
}

/// Social, hosting and site-builder domains: a company whose "website" is a
/// page there has not told us anything about the platform's own people.
const SHARED_HOSTS: &[&str] = &[
    "facebook.com",
    "linkedin.com",
    "instagram.com",
    "x.com",
    "twitter.com",
    "xing.com",
    "youtube.com",
    "google.com",
    "wixsite.com",
    "wordpress.com",
    "github.io",
    "business.site",
];

pub(super) fn shared_host(domain: &str) -> bool {
    domain.starts_with("jimdo")
        || SHARED_HOSTS
            .iter()
            .any(|h| domain == *h || domain.ends_with(&format!(".{h}")))
}

/// The `VALUES ?site { … }` list: http/https, with/without `www.`, with/without a
/// trailing slash.
fn site_values(domain: &str) -> String {
    let sites: Vec<String> = ["https://", "http://"]
        .iter()
        .flat_map(|s| [format!("{s}{domain}"), format!("{s}www.{domain}")])
        .flat_map(|u| [format!("<{u}>"), format!("<{u}/>")])
        .collect();
    format!("VALUES ?site {{ {} }}", sites.join(" "))
}

fn sparql(domain: &str) -> String {
    format!(
        "SELECT ?item ?prop ?personLabel WHERE {{ {} ?item wdt:P856 ?site . \
         VALUES ?prop {{ wdt:P169 wdt:P1037 wdt:P488 }} ?item ?prop ?person . \
         SERVICE wikibase:label {{ bd:serviceParam wikibase:language \"en\". }} }}",
        site_values(domain)
    )
}

fn role(prop_uri: &str) -> Option<&'static str> {
    match prop_uri.rsplit('/').next()? {
        "P169" => Some("CEO"),
        "P1037" => Some("Director / manager"),
        "P488" => Some("Chairperson"),
        _ => None,
    }
}

/// `Q123` from an entity URI or label; anything else is rejected.
pub(super) fn qid(s: &str) -> Option<&str> {
    let q = s.rsplit('/').next()?;
    (q.len() > 1 && q.starts_with('Q') && q[1..].bytes().all(|b| b.is_ascii_digit())).then_some(q)
}

fn map(resp: Response) -> Found {
    let mut items: Vec<&str> = resp
        .results
        .bindings
        .iter()
        .filter_map(|r| qid(&r.item.value))
        .collect();
    items.sort_unstable();
    items.dedup();
    let [item] = items.as_slice() else {
        return if items.is_empty() {
            Found::default()
        } else {
            Found::warn(ambiguous("Wikidata"))
        };
    };
    let url = format!("https://www.wikidata.org/wiki/{item}");
    let contacts = resp
        .results
        .bindings
        .iter()
        // An unlabelled person comes back as its bare Q-id: not a name.
        .filter(|r| qid(&r.person_label.value).is_none())
        .filter_map(|r| {
            let name = r.person_label.value.trim();
            (!name.is_empty()).then(|| {
                person(
                    name.into(),
                    role(&r.prop.value).map(Into::into),
                    ContactSource::Wikidata,
                    url.clone(),
                )
            })
        })
        .collect();
    Found {
        contacts,
        warnings: Vec::new(),
    }
}

pub(super) async fn lookup(domain: &str) -> Found {
    let Some(domain) = safe_domain(domain).filter(|d| !shared_host(d)) else {
        return Found::default();
    };
    let query = sparql(domain);
    let req = get(ENDPOINT)
        .header(reqwest::header::ACCEPT, "application/sparql-results+json")
        .query(&[("format", "json"), ("query", query.as_str())]);
    match fetch_json_within::<Response>(req, SLOW_REQUEST_TIMEOUT).await {
        Ok(resp) => map(resp),
        Err(e) => Found::warn(failure("Wikidata", &e)),
    }
}

#[cfg(test)]
mod tests;
