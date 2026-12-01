mod cache;
mod crawl;
mod dom;
mod domain;
mod extract;
mod hunter;
mod links;
mod merge;
mod robots;

use std::time::{Duration, Instant};

use reqwest::Url;
use serde::Serialize;

pub(crate) use extract::PageText;
pub use extract::{ContactKind, ContactSource, LookupContact};
pub(crate) use merge::merge;

use crate::ipc_contracts::provider_slots::HUNTER_KEY;

/// The website crawl stops starting new pages after this (the command's own
/// timeout is only a backstop, so a slow site still returns partial results).
const CRAWL_BUDGET: Duration = Duration::from_secs(40);
const MAX_WARNINGS: usize = 20;

/// Wire shape of `company_contacts_lookup`.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LookupResult {
    pub contacts: Vec<LookupContact>,
    pub pages_visited: Vec<String>,
    pub warnings: Vec<String>,
    /// Visible text of each visited page (≤8 kB each), for the AI stage.
    /// Backend-only: never serialized, never sent over IPC.
    #[serde(skip)]
    #[allow(dead_code)] // read by the AI stage (later step)
    pub(crate) page_texts: Vec<PageText>,
}

/// Pure assembly of the final result from crawled pages and the Hunter outcome.
fn assemble(
    domain: &str,
    pages: Vec<crawl::Page>,
    mut warnings: Vec<String>,
    hunter: Option<Result<Vec<LookupContact>, hunter::HunterError>>,
) -> LookupResult {
    let (mut all, mut page_texts, mut pages_visited) = (Vec::new(), Vec::new(), Vec::new());
    for page in pages {
        let url = page.url.to_string();
        let x = extract::extract_page(&url, &page.html, domain);
        all.extend(x.contacts);
        page_texts.push(PageText {
            url: url.clone(),
            text: x.text,
        });
        pages_visited.push(url);
    }
    let mut hunter_warning = None;
    match hunter {
        Some(Ok(found)) => all.extend(found),
        Some(Err(e)) => hunter_warning = Some(e.to_string()),
        None => {}
    }
    warnings.truncate(MAX_WARNINGS - usize::from(hunter_warning.is_some()));
    warnings.extend(hunter_warning);
    LookupResult {
        contacts: merge(all),
        pages_visited,
        warnings,
        page_texts,
    }
}

/// Hunter stage, when the user saved a key. Has its own timeout and runs
/// concurrently with the crawl.
async fn hunter_stage(domain: &str) -> Option<Result<Vec<LookupContact>, hunter::HunterError>> {
    let key = match crate::credentials::read_credential(&format!("ai:{HUNTER_KEY}")) {
        Ok(Some(key)) => key,
        Ok(None) => return None,
        Err(e) => {
            log::warn!("[company_contacts] hunter key unreadable: {e}");
            return None;
        }
    };
    let search = hunter::domain_search(domain, &key);
    Some(
        tokio::time::timeout(hunter::TIMEOUT, search)
            .await
            .unwrap_or_else(|_| Err(hunter::HunterError::Other("timed out".into()))),
    )
}

async fn run(start: Url) -> LookupResult {
    let host = links::host_key(&start);
    let deadline = Instant::now() + CRAWL_BUDGET;
    let hunter_domain = domain::registrable(&host);
    let (crawled, hunter) =
        tokio::join!(crawl::crawl(&start, deadline), hunter_stage(&hunter_domain));
    // Parsing untrusted HTML is CPU work: keep it off the async workers.
    tokio::task::spawn_blocking(move || assemble(&host, crawled.pages, crawled.warnings, hunter))
        .await
        .unwrap_or_else(|_| {
            assemble(
                "",
                Vec::new(),
                vec!["Contact extraction failed".into()],
                None,
            )
        })
}

/// Worth remembering: something was found or visited (a failed lookup must not
/// pin its failure for the cache lifetime).
fn cacheable(r: &LookupResult) -> bool {
    !r.pages_visited.is_empty() || !r.contacts.is_empty()
}

/// Look up contacts for `website` (an http(s) URL). Never fails: problems are
/// reported in `warnings` so partial results still reach the user. Results are
/// cached in memory per registrable domain for 10 minutes and concurrent
/// lookups of one domain share a single run (no Hunter credit spent twice).
/// `_company_name` is reserved for the AI stage.
pub async fn lookup(website: &str, _company_name: &str) -> LookupResult {
    let Ok(start) = Url::parse(website) else {
        return assemble("", Vec::new(), vec!["Invalid website URL".into()], None);
    };
    let key = domain::registrable(&links::host_key(&start));
    cache::LOOKUPS
        .get_or_run(&key, cacheable, || run(start))
        .await
}

#[cfg(test)]
mod tests;
