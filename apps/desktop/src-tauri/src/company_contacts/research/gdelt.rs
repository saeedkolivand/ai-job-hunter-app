//! Recent news from the GDELT DOC 2.0 API: articles whose text contains the
//! exact company name. The query sends only the name; GDELT sees no profile.

use std::time::Duration;

use serde::Deserialize;

use super::NewsItem;
use crate::company_contacts::lookup::{fetch_json_within, get, normalize_name, FetchError};

const ENDPOINT: &str = "https://api.gdeltproject.org/api/v2/doc/doc";
/// Fetched, then filtered to titles that name the company (a text match alone
/// also hits unrelated namesakes), so more than [`KEEP`] are asked for.
const ASK: &str = "10";
const KEEP: usize = 5;
/// Live answers take 11-13 s; the research run's news stage budget must exceed this.
pub(crate) const REQUEST_TIMEOUT: Duration = Duration::from_secs(25);
const MAX_NAME_CHARS: usize = 100;

#[derive(Deserialize)]
struct Response {
    #[serde(default)]
    articles: Vec<Article>,
}

#[derive(Deserialize)]
struct Article {
    #[serde(default)]
    url: String,
    #[serde(default)]
    title: String,
    #[serde(default)]
    seendate: String,
    #[serde(default)]
    domain: String,
}

/// The exact-phrase query for `name`, `None` when it is too short or would
/// break out of the quotes.
fn phrase(name: &str) -> Option<String> {
    let name = name.trim();
    let ok = (3..=MAX_NAME_CHARS).contains(&name.chars().count())
        && !name.chars().any(|c| c == '"' || c.is_control());
    ok.then(|| format!("\"{name}\""))
}

/// `2026-10-15` from GDELT's `20261015T123000Z`.
fn date(seen: &str) -> String {
    match (seen.get(..4), seen.get(4..6), seen.get(6..8)) {
        (Some(y), Some(m), Some(d)) if seen.bytes().take(8).all(|b| b.is_ascii_digit()) => {
            format!("{y}-{m}-{d}")
        }
        _ => String::new(),
    }
}

/// `wanted` (already normalised) occurs in `title` as whole tokens: `SAP` is not in `Sapphire`.
fn names_company(title: &str, wanted: &str) -> bool {
    let words = |s: &str| {
        normalize_name(s)
            .split(|c: char| !c.is_alphanumeric())
            .filter(|w| !w.is_empty())
            .map(str::to_string)
            .collect::<Vec<_>>()
    };
    let (title, wanted) = (words(title), words(wanted));
    !wanted.is_empty() && title.windows(wanted.len()).any(|w| w == wanted.as_slice())
}

fn map(resp: Response, company: &str) -> Vec<NewsItem> {
    let wanted = normalize_name(company);
    resp.articles
        .into_iter()
        .filter(|a| !a.title.trim().is_empty() && !a.url.is_empty())
        .filter(|a| names_company(&a.title, &wanted))
        .take(KEEP)
        .map(|a| NewsItem {
            date: date(&a.seendate),
            title: a.title,
            url: a.url,
            domain: a.domain,
        })
        .collect()
}

/// News about `company` from the last six months, newest first. `Ok(vec![])`
/// when the name is unusable or nothing matched.
pub(crate) async fn fetch(company: &str) -> Result<Vec<NewsItem>, FetchError> {
    let Some(query) = phrase(company) else {
        return Ok(Vec::new());
    };
    let req = get(ENDPOINT).query(&[
        ("query", query.as_str()),
        ("mode", "artlist"),
        ("format", "json"),
        ("maxrecords", ASK),
        ("timespan", "6m"),
        ("sort", "datedesc"),
    ]);
    Ok(map(
        fetch_json_within::<Response>(req, REQUEST_TIMEOUT).await?,
        company,
    ))
}

#[cfg(test)]
mod tests;
