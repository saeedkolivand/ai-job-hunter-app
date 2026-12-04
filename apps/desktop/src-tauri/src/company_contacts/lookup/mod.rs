mod cache;
mod crawl;
mod dom;
mod domain;
mod extract;
mod hunter;
mod links;
mod merge;
mod robots;
mod site;
mod sources;
mod warning;

use std::time::{Duration, Instant};

use reqwest::Url;
use serde::Serialize;

pub(crate) use dom::is_invisible;
pub(crate) use domain::related_domain;
pub(crate) use extract::PageText;
pub use extract::{ContactKind, ContactSource, LookupContact};
pub(crate) use merge::merge;
pub(crate) use site::{crawl_site, Site};
pub use sources::Place;
pub(crate) use sources::{
    fetch_json, fetch_json_within, get, lookup_facts, lookup_official_sites, normalize_name,
    FetchError,
};
pub use warning::{LookupWarning, LookupWarningCode};

use crate::ipc_contracts::provider_slots::HUNTER_KEY;
use warning::LookupWarningCode as W;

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
    pub warnings: Vec<LookupWarning>,
    /// Visible text of each visited page (≤8 kB each), for the AI stage.
    /// Backend-only: never serialized, never sent over IPC.
    #[serde(skip)]
    pub(crate) page_texts: Vec<PageText>,
}

/// Pure assembly of the final result from crawled pages and the Hunter outcome.
fn assemble(
    domain: &str,
    pages: Vec<crawl::Page>,
    mut warnings: Vec<LookupWarning>,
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
        Some(Err(e)) => hunter_warning = Some(hunter_warning_for(&e)),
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

fn hunter_warning_for(e: &hunter::HunterError) -> LookupWarning {
    use hunter::HunterError as H;
    let w = |c| LookupWarning::new(c).source("Hunter");
    match e {
        H::InvalidKey => w(W::KeyInvalid),
        H::Forbidden => w(W::AccessRefused),
        H::QuotaReached => w(W::RateLimited),
        H::TimedOut => w(W::SourceTimedOut),
        H::Other(m) => w(W::SourceFailed).detail(m.clone()),
    }
}

/// Hunter stage, when the user saved a key. Has its own timeout and runs
/// concurrently with the crawl.
async fn hunter_stage(domain: &str) -> Option<Result<Vec<LookupContact>, hunter::HunterError>> {
    let key = match crate::credentials::read_credential(&format!("ai:{HUNTER_KEY}")) {
        Ok(Some(key)) => key,
        Ok(None) => return None,
        Err(e) => {
            let reason = crate::observability::sanitize_reason(&e.to_string());
            log::warn!("[company_contacts] hunter key unreadable: {reason}");
            return None;
        }
    };
    let search = hunter::domain_search(domain, &key);
    Some(
        tokio::time::timeout(hunter::TIMEOUT, search)
            .await
            .unwrap_or(Err(hunter::HunterError::TimedOut)),
    )
}

/// Fold the register / Wikidata contributions into an assembled result. They
/// come after the crawl's contacts, so on a name clash the website row wins.
fn with_sources(mut r: LookupResult, found: sources::Found) -> LookupResult {
    r.contacts.extend(found.contacts);
    r.contacts = merge(r.contacts);
    r.warnings.extend(found.warnings);
    r.warnings.truncate(MAX_WARNINGS);
    r
}

/// A bare domain (no path/query): the only case Wikidata is asked about.
pub(crate) fn is_root_site(u: &Url) -> bool {
    matches!(u.path(), "" | "/") && u.query().is_none()
}

/// Cache key: everything that changes what `run` returns.
fn cache_key(start: &Url, company_name: &str, place: &Place) -> String {
    format!(
        "{}|{}|{}|{}",
        domain::registrable(&links::host_key(start)),
        place.key(),
        sources::normalize_name(company_name),
        is_root_site(start)
    )
}

async fn run(start: Url, company_name: String, place: Place) -> LookupResult {
    let host = links::host_key(&start);
    let deadline = Instant::now() + CRAWL_BUDGET;
    let hunter_domain = domain::registrable(&host);
    let root_site = is_root_site(&start);
    let (crawled, hunter, found) = tokio::join!(
        crawl::crawl(&start, deadline),
        hunter_stage(&hunter_domain),
        sources::run_all(&hunter_domain, &company_name, &place, root_site)
    );
    // Parsing untrusted HTML is CPU work: keep it off the async workers.
    let assembled = tokio::task::spawn_blocking(move || {
        assemble(&host, crawled.pages, crawled.warnings, hunter)
    })
    .await
    .unwrap_or_else(|_| {
        assemble(
            "",
            Vec::new(),
            vec![LookupWarning::new(W::ExtractionFailed)],
            None,
        )
    });
    with_sources(assembled, found)
}

/// Every http(s) link of one page, for tests of consumers of [`Site`].
#[cfg(test)]
pub(crate) fn anchors_of_page(page_url: &str, html: &str) -> Vec<Url> {
    let base = Url::parse(page_url).expect("test page url");
    links::anchors(&base, html)
        .into_iter()
        .map(|(u, _)| u)
        .collect()
}

/// Registrable domain (eTLD+1) of `website`, the same key `lookup` uses.
pub(crate) fn registrable_domain_of(website: &str) -> Option<String> {
    let url = Url::parse(website).ok()?;
    Some(domain::registrable(&links::host_key(&url)))
}

/// Fold AI-derived names into a finished result. Existing (website / register /
/// Hunter) rows come first, so they win clashes; the contact and warning caps hold.
pub(crate) fn fold_names(
    r: &mut LookupResult,
    names: Vec<LookupContact>,
    warnings: Vec<LookupWarning>,
) {
    r.contacts.extend(names);
    r.contacts = merge(std::mem::take(&mut r.contacts));
    r.warnings.extend(warnings);
    r.warnings.truncate(MAX_WARNINGS);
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
/// `company_name` and `place` feed the public-register sources.
pub async fn lookup(website: &str, company_name: &str, place: &Place) -> LookupResult {
    let Ok(start) = Url::parse(website) else {
        return assemble(
            "",
            Vec::new(),
            vec![LookupWarning::new(W::InvalidWebsite)],
            None,
        );
    };
    let key = cache_key(&start, company_name, place);
    cache::LOOKUPS
        .get_or_run(&key, cacheable, || {
            run(start, company_name.to_string(), place.clone())
        })
        .await
}

#[cfg(test)]
mod tests;
