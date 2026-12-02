//! Optional Hunter.io domain search (BYO key). Any failure is returned as a
//! typed [`HunterError`]; the caller turns it into a warning so the website
//! results still come back.
//!
//! Only emails Hunter actually FOUND on the web are requested
//! (`provenance=found`): its pattern-guessed (`inferred`) addresses are
//! excluded on purpose, the app never guesses emails.

use std::sync::LazyLock;
use std::time::Duration;

use reqwest::header::HeaderValue;
use reqwest::Url;
use serde::Deserialize;

use super::extract::{is_generic, ContactKind, ContactSource, LookupContact};
use crate::net::http::{build_no_redirect_client, read_bytes_capped};

const ENDPOINT: &str = "https://api.hunter.io/v2/domain-search";
pub(crate) const TIMEOUT: Duration = Duration::from_secs(15);
const BODY_CAP: usize = 1024 * 1024;

/// No redirects: the API key header must never travel to another URL.
static CLIENT: LazyLock<Option<reqwest::Client>> =
    LazyLock::new(|| build_no_redirect_client(TIMEOUT).ok());

#[derive(Debug, thiserror::Error)]
pub(crate) enum HunterError {
    #[error("Hunter key invalid")]
    InvalidKey,
    #[error("Hunter refused the request: check your Hunter account (free plans with a disposable sign-up email are blocked)")]
    Forbidden,
    #[error("Hunter quota reached")]
    QuotaReached,
    #[error("Hunter lookup timed out")]
    TimedOut,
    #[error("Hunter lookup failed: {0}")]
    Other(String),
}

#[derive(Deserialize)]
struct Response {
    data: Option<Data>,
}

#[derive(Deserialize)]
struct Data {
    #[serde(default)]
    emails: Vec<HunterEmail>,
}

#[derive(Deserialize)]
struct HunterEmail {
    value: Option<String>,
    first_name: Option<String>,
    last_name: Option<String>,
    position: Option<String>,
    confidence: Option<u64>,
    verification: Option<Verification>,
    #[serde(default)]
    sources: Vec<Source>,
}

#[derive(Deserialize)]
struct Verification {
    status: Option<String>,
}

#[derive(Deserialize)]
struct Source {
    uri: Option<String>,
}

fn non_empty(s: Option<String>) -> Option<String> {
    s.map(|s| s.trim().to_string()).filter(|s| !s.is_empty())
}

/// A source page link is shown to the user and opened: http(s) only.
fn http_uri(s: Option<String>) -> Option<String> {
    let url = Url::parse(non_empty(s)?.as_str()).ok()?;
    matches!(url.scheme(), "http" | "https").then(|| url.to_string())
}

/// Map Hunter's `data.emails[]` into [`LookupContact`]s (source `hunter`).
/// Entries without an address are dropped; entries without a name are inboxes.
fn map_response(resp: Response, domain: &str) -> Vec<LookupContact> {
    let fallback_url = format!("https://hunter.io/search/{domain}");
    resp.data
        .map(|d| d.emails)
        .unwrap_or_default()
        .into_iter()
        .filter_map(|e| {
            let email = non_empty(e.value)?.to_ascii_lowercase();
            let (local, _) = email.split_once('@')?;
            let name = non_empty(Some(format!(
                "{} {}",
                e.first_name.unwrap_or_default(),
                e.last_name.unwrap_or_default()
            )));
            let person = name.is_some() && !is_generic(local);
            Some(LookupContact {
                kind: if person {
                    ContactKind::Person
                } else {
                    ContactKind::Inbox
                },
                name,
                role: non_empty(e.position),
                email: Some(email),
                source: ContactSource::Hunter,
                source_url: e
                    .sources
                    .into_iter()
                    .find_map(|s| http_uri(s.uri))
                    .unwrap_or_else(|| fallback_url.clone()),
                confidence: e.confidence.map(|c| c.min(100) as u8),
                verification: e.verification.and_then(|v| non_empty(v.status)),
            })
        })
        .collect()
}

pub(crate) fn parse_body(body: &[u8], domain: &str) -> Result<Vec<LookupContact>, HunterError> {
    let resp: Response = serde_json::from_slice(body)
        .map_err(|_| HunterError::Other("unexpected response".into()))?;
    Ok(map_response(resp, domain))
}

/// Typed outcome of a response status. Any 3xx is a failure (redirects are
/// never followed), as is every other non-2xx.
fn check_status(status: u16) -> Result<(), HunterError> {
    match status {
        401 => Err(HunterError::InvalidKey),
        403 => Err(HunterError::Forbidden),
        429 => Err(HunterError::QuotaReached),
        s if !(200..300).contains(&s) => Err(HunterError::Other(format!("HTTP {s}"))),
        _ => Ok(()),
    }
}

/// The `GET /v2/domain-search` request: HR / executive / management contacts
/// that Hunter found (not inferred), at most 10 (one credit). The key travels
/// in the `X-API-KEY` header, marked sensitive, never in the URL.
fn build_request(
    client: &reqwest::Client,
    domain: &str,
    key: &str,
) -> Result<reqwest::Request, HunterError> {
    let mut key = HeaderValue::from_str(key.trim()).map_err(|_| HunterError::InvalidKey)?;
    key.set_sensitive(true);
    client
        .get(ENDPOINT)
        .header("X-API-KEY", key)
        .query(&[
            ("domain", domain),
            ("provenance", "found"),
            ("department", "hr,executive,management"),
            ("limit", "10"),
        ])
        .timeout(TIMEOUT)
        .build()
        .map_err(|e| HunterError::Other(e.without_url().to_string()))
}

pub(crate) async fn domain_search(
    domain: &str,
    key: &str,
) -> Result<Vec<LookupContact>, HunterError> {
    let client = CLIENT
        .as_ref()
        .ok_or_else(|| HunterError::Other("HTTP client unavailable".into()))?;
    let request = build_request(client, domain, key)?;
    let resp = client
        .execute(request)
        .await
        .map_err(|e| HunterError::Other(e.without_url().to_string()))?;
    check_status(resp.status().as_u16())?;
    let body = read_bytes_capped(resp, BODY_CAP)
        .await
        .map_err(|e| HunterError::Other(e.to_string()))?;
    parse_body(&body, domain)
}

#[cfg(test)]
mod tests;
