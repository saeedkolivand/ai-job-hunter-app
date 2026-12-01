//! Optional Hunter.io domain search (BYO key). Any failure is returned as a
//! typed [`HunterError`]; the caller turns it into a warning so the website
//! results still come back.

use std::time::Duration;

use serde::Deserialize;

use super::extract::{ContactKind, ContactSource, LookupContact};
use crate::net::http::{read_bytes_capped, shared};

const ENDPOINT: &str = "https://api.hunter.io/v2/domain-search";
const TIMEOUT: Duration = Duration::from_secs(15);
const BODY_CAP: usize = 1024 * 1024;

#[derive(Debug, thiserror::Error)]
pub(crate) enum HunterError {
    #[error("Hunter key invalid")]
    InvalidKey,
    #[error("Hunter quota reached")]
    QuotaReached,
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
    #[serde(default)]
    sources: Vec<Source>,
}

#[derive(Deserialize)]
struct Source {
    uri: Option<String>,
}

fn non_empty(s: Option<String>) -> Option<String> {
    s.map(|s| s.trim().to_string()).filter(|s| !s.is_empty())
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
            if !email.contains('@') {
                return None;
            }
            let name = non_empty(Some(format!(
                "{} {}",
                e.first_name.unwrap_or_default(),
                e.last_name.unwrap_or_default()
            )));
            Some(LookupContact {
                kind: if name.is_some() {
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
                    .find_map(|s| non_empty(s.uri))
                    .unwrap_or_else(|| fallback_url.clone()),
                confidence: e.confidence.map(|c| c.min(100) as u8),
            })
        })
        .collect()
}

pub(crate) fn parse_body(body: &[u8], domain: &str) -> Result<Vec<LookupContact>, HunterError> {
    let resp: Response = serde_json::from_slice(body)
        .map_err(|_| HunterError::Other("unexpected response".into()))?;
    Ok(map_response(resp, domain))
}

/// `GET /v2/domain-search` for HR + executive contacts. The key travels in the
/// `X-API-KEY` header, never in the URL, so it cannot leak through logs/errors.
pub(crate) async fn domain_search(
    domain: &str,
    key: &str,
) -> Result<Vec<LookupContact>, HunterError> {
    let resp = shared()
        .get(ENDPOINT)
        .header("X-API-KEY", key)
        .query(&[
            ("domain", domain),
            ("department", "hr,executive"),
            ("limit", "10"),
        ])
        .timeout(TIMEOUT)
        .send()
        .await
        .map_err(|e| HunterError::Other(e.without_url().to_string()))?;
    match resp.status().as_u16() {
        401 => return Err(HunterError::InvalidKey),
        429 => return Err(HunterError::QuotaReached),
        s if !(200..300).contains(&s) => return Err(HunterError::Other(format!("HTTP {s}"))),
        _ => {}
    }
    let body = read_bytes_capped(resp, BODY_CAP)
        .await
        .map_err(|e| HunterError::Other(e.to_string()))?;
    parse_body(&body, domain)
}

#[cfg(test)]
mod tests;
