//! Free, additive contact sources beyond the website crawl: public company
//! registers (France, Norway, UK with the user's own key) and Wikidata. They
//! only ever ADD people (kind `person`, no email); a failure, an unreachable
//! host or an ambiguous match becomes a warning, never a failed lookup.
//!
//! Registry matching is deliberately conservative ([`names_match`] +
//! [`Place::matches`]): an entry is accepted only when the normalised names are
//! equal and, when the caller knows a postcode or city, one of them matches too.
//! Nothing is guessed.

mod fr;
mod no;
mod uk;
mod wikidata;
pub(crate) use wikidata::{lookup_facts, lookup_official_sites};

use std::future::Future;
use std::time::Duration;

use reqwest::header::USER_AGENT;
use serde::de::DeserializeOwned;

use super::dom;
use super::extract::{ContactKind, ContactSource, LookupContact};
use super::warning::{LookupWarning, LookupWarningCode as W};
use crate::net::http::read_bytes_capped;

/// One HTTP request. The whole source (search + detail call) gets [`BUDGET`].
const REQUEST_TIMEOUT: Duration = Duration::from_secs(8);
/// Wikidata's uncached SPARQL queries occasionally exceed [`REQUEST_TIMEOUT`].
pub(super) const SLOW_REQUEST_TIMEOUT: Duration = Duration::from_secs(15);
const BUDGET: Duration = Duration::from_secs(20);
const BODY_CAP: usize = 1024 * 1024;
/// Wikimedia's User-Agent policy wants a descriptive, contactable client string.
const DESCRIPTIVE_UA: &str =
    "ai-job-hunter (desktop app; +https://github.com/saeedkolivand/ai-job-hunter-app)";
/// Trailing tokens dropped by [`normalize_name`].
const LEGAL_FORMS: &[&str] = &[
    "gmbh", "mbh", "ag", "sas", "sarl", "sa", "ltd", "limited", "plc", "as", "asa", "inc", "llc",
    "ek", "kg", "ug", "co", "se",
];

/// What the caller knows about where the company is (all optional, all
/// renderer-supplied, so validated and clamped by [`Place::parse`]).
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct Place {
    pub country: Option<String>,
    pub postcode: Option<String>,
    pub city: Option<String>,
}

impl Place {
    /// Lenient: invalid or oversized parts are dropped, never an error.
    pub fn parse(country: Option<&str>, postcode: Option<&str>, city: Option<&str>) -> Self {
        let clean = |s: Option<&str>, max: usize| {
            let s = s?.trim();
            (!s.is_empty() && s.chars().count() <= max && !s.chars().any(char::is_control))
                .then(|| s.to_string())
        };
        Self {
            country: clean(country, 2)
                .filter(|c| c.len() == 2 && c.chars().all(|c| c.is_ascii_alphabetic()))
                .map(|c| c.to_ascii_uppercase()),
            postcode: clean(postcode, 12).filter(|p| {
                p.chars()
                    .all(|c| c.is_ascii_alphanumeric() || c == ' ' || c == '-')
            }),
            city: clean(city, 80),
        }
    }

    /// Cache-key fragment: the registers depend on all three.
    pub(crate) fn key(&self) -> String {
        format!(
            "{}|{}|{}",
            self.country.as_deref().unwrap_or(""),
            self.postcode.as_deref().unwrap_or(""),
            self.city.as_deref().unwrap_or("").to_lowercase()
        )
    }

    /// Whether a candidate's postcode/city agrees with ours. With neither known
    /// nothing confirms the match, so it does not (a name alone is not enough).
    pub(crate) fn matches(&self, postcode: Option<&str>, city: Option<&str>) -> bool {
        let pc = |s: &str| {
            s.split_whitespace()
                .collect::<String>()
                .to_ascii_uppercase()
        };
        let ci = |s: &str| s.trim().to_lowercase();
        let post = matches!((&self.postcode, postcode), (Some(a), Some(b)) if pc(a) == pc(b));
        let town = matches!((&self.city, city), (Some(a), Some(b)) if ci(a) == ci(b));
        post || town
    }
}

/// Lowercase, punctuation to spaces, trailing legal forms removed
/// (`ACME GmbH & Co. KG` becomes `acme`). Dots are dropped first, so `e.K.` is `ek` and `S.A.R.L.` is `sarl`.
pub(crate) fn normalize_name(name: &str) -> String {
    let folded = name.to_lowercase().replace('.', "");
    let mut tokens: Vec<&str> = folded
        .split(|c: char| !c.is_alphanumeric())
        .filter(|t| !t.is_empty())
        .collect();
    while tokens.len() > 1 && tokens.last().is_some_and(|t| LEGAL_FORMS.contains(t)) {
        tokens.pop();
    }
    tokens.join(" ")
}

pub(crate) fn names_match(a: &str, b: &str) -> bool {
    let (a, b) = (normalize_name(a), normalize_name(b));
    !a.is_empty() && a == b
}

/// What one source contributed.
#[derive(Debug, Default)]
pub(crate) struct Found {
    pub contacts: Vec<LookupContact>,
    pub warnings: Vec<LookupWarning>,
}

impl Found {
    pub(crate) fn warn(w: LookupWarning) -> Self {
        Self {
            contacts: Vec::new(),
            warnings: vec![w],
        }
    }
}

const MAX_TEXT_CHARS: usize = 80;

/// Third-party text shown to the user and later fed to a model: invisible and
/// bidi characters stripped, whitespace collapsed, length clamped.
fn clean(s: &str) -> String {
    let s: String = s.chars().filter(|c| !dom::is_invisible(*c)).collect();
    s.split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .chars()
        .take(MAX_TEXT_CHARS)
        .collect()
}

/// A person from a register / Wikidata: no email, never an inbox.
pub(crate) fn person(
    name: String,
    role: Option<String>,
    source: ContactSource,
    source_url: String,
) -> LookupContact {
    LookupContact {
        kind: ContactKind::Person,
        name: Some(clean(&name)),
        role: role.map(|r| clean(&r)).filter(|r| !r.is_empty()),
        email: None,
        source,
        source_url,
        confidence: None,
        verification: None,
    }
}

/// Why a request failed (a status is kept so callers can map 401/429).
#[derive(Debug, PartialEq, Eq)]
pub(crate) enum FetchError {
    Status(u16),
    /// The request deadline expired (reqwest's `is_timeout`).
    Timeout,
    Other(String),
}

/// Send `req` with the shared timeout and body cap and parse the JSON body.
/// Only a 2xx counts as success (a 3xx from a no-redirect client is a failure).
pub(crate) async fn fetch_json<T: DeserializeOwned>(
    req: reqwest::RequestBuilder,
) -> Result<T, FetchError> {
    fetch_json_within(req, REQUEST_TIMEOUT).await
}

/// [`fetch_json`] with a caller-chosen request timeout, for a slow source.
pub(crate) async fn fetch_json_within<T: DeserializeOwned>(
    req: reqwest::RequestBuilder,
    timeout: Duration,
) -> Result<T, FetchError> {
    let resp = req.timeout(timeout).send().await.map_err(|e| {
        if e.is_timeout() {
            FetchError::Timeout
        } else {
            FetchError::Other(e.without_url().to_string())
        }
    })?;
    let status = resp.status().as_u16();
    if !(200..300).contains(&status) {
        return Err(FetchError::Status(status));
    }
    let body = read_bytes_capped(resp, BODY_CAP)
        .await
        .map_err(|e| FetchError::Other(e.to_string()))?;
    serde_json::from_slice(&body).map_err(|_| FetchError::Other("unexpected response".into()))
}

/// `GET url` on the shared client with the descriptive User-Agent.
pub(crate) fn get(url: &str) -> reqwest::RequestBuilder {
    crate::net::http::shared()
        .get(url)
        .header(USER_AGENT, DESCRIPTIVE_UA)
}

/// Warning for a failed register call (`detail` = HTTP status or reason).
pub(crate) fn failure(label: &str, e: &FetchError) -> LookupWarning {
    let detail = match e {
        FetchError::Timeout => return LookupWarning::new(W::SourceTimedOut).source(label),
        FetchError::Status(s) => format!("HTTP {s}"),
        FetchError::Other(m) => m.clone(),
    };
    LookupWarning::new(W::SourceFailed)
        .source(label)
        .detail(detail)
}

/// No single register / Wikidata entry matched with confidence.
pub(crate) fn ambiguous(label: &str) -> LookupWarning {
    LookupWarning::new(W::AmbiguousMatch).source(label)
}

/// One source under its own [`BUDGET`]; a timeout is just a warning.
async fn bounded(label: &str, f: impl Future<Output = Found>) -> Found {
    tokio::time::timeout(BUDGET, f)
        .await
        .unwrap_or_else(|_| Found::warn(LookupWarning::new(W::SourceTimedOut).source(label)))
}

/// Run every applicable source concurrently. Never fails. `root_site`: the
/// website is a bare domain (no path), the only case Wikidata is asked about.
pub(crate) async fn run_all(
    domain: &str,
    company_name: &str,
    place: &Place,
    root_site: bool,
) -> Found {
    let named = !normalize_name(company_name).is_empty();
    let register = async {
        if !named {
            return Found::default();
        }
        match place.country.as_deref() {
            Some("FR") => bounded("French register", fr::lookup(company_name, place)).await,
            Some("NO") => bounded("Norwegian register", no::lookup(company_name, place)).await,
            Some("GB") => bounded("Companies House", uk::lookup(company_name, place)).await,
            _ => Found::default(),
        }
    };
    let (a, b) = tokio::join!(
        register,
        bounded(
            "Wikidata",
            wikidata::lookup(if root_site { domain } else { "" })
        )
    );
    Found {
        contacts: [a.contacts, b.contacts].concat(),
        warnings: [a.warnings, b.warnings].concat(),
    }
}

#[cfg(test)]
mod tests;
