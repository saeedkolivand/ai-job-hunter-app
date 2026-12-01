//! On-demand contact lookup for one company: a polite crawl of its own website
//! (`crawl`), deterministic extraction (`extract`) and, when the user saved a
//! Hunter key, a Hunter domain search (`hunter`). An AI extraction stage is
//! added later and consumes [`LookupResult::page_texts`].

mod crawl;
mod extract;
mod hunter;

use std::collections::HashMap;

use reqwest::Url;
use serde::Serialize;

pub(crate) use extract::PageText;
pub use extract::{ContactKind, ContactSource, LookupContact};

use crate::ipc_contracts::provider_slots::HUNTER_KEY;

/// Wire shape of `company_contacts_lookup`.
#[derive(Debug, Serialize)]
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

fn dedupe_key(c: &LookupContact) -> String {
    match (&c.email, &c.name) {
        (Some(e), _) => format!("e:{e}"),
        (None, Some(n)) => format!("n:{}", n.to_lowercase()),
        (None, None) => String::new(),
    }
}

/// Merge candidates by email, then by lowercased name. The first occurrence
/// wins; later ones only fill its missing name/role/confidence. Persons come
/// before inboxes (stable otherwise).
pub(crate) fn merge(all: Vec<LookupContact>) -> Vec<LookupContact> {
    let mut seen: HashMap<String, usize> = HashMap::new();
    let mut out: Vec<LookupContact> = Vec::new();
    for c in all {
        let key = dedupe_key(&c);
        if key.is_empty() {
            continue;
        }
        // An email-less person may match an emailed one by name.
        let name_key = c.name.as_ref().map(|n| format!("n:{}", n.to_lowercase()));
        let hit = seen
            .get(&key)
            .or_else(|| name_key.as_ref().and_then(|k| seen.get(k)))
            .copied();
        if let Some(i) = hit {
            let first = &mut out[i];
            first.name = first.name.take().or(c.name);
            first.role = first.role.take().or(c.role);
            first.email = first.email.take().or(c.email);
            first.confidence = first.confidence.or(c.confidence);
            if let Some(n) = &first.name {
                first.kind = ContactKind::Person;
                seen.insert(format!("n:{}", n.to_lowercase()), i);
            }
            continue;
        }
        seen.insert(key, out.len());
        if let Some(k) = name_key {
            seen.insert(k, out.len());
        }
        out.push(c);
    }
    out.sort_by_key(|c| c.kind == ContactKind::Inbox);
    out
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
    match hunter {
        Some(Ok(found)) => all.extend(found),
        Some(Err(e)) => warnings.push(e.to_string()),
        None => {}
    }
    LookupResult {
        contacts: merge(all),
        pages_visited,
        warnings,
        page_texts,
    }
}

/// Look up contacts for `website` (an http(s) URL). Never fails: problems are
/// reported in `warnings` so partial results still reach the user.
/// `_company_name` is reserved for the AI stage.
pub async fn lookup(website: &str, _company_name: &str) -> LookupResult {
    let Ok(start) = Url::parse(website) else {
        return assemble("", Vec::new(), vec!["Invalid website URL".into()], None);
    };
    let domain = crawl::host_key(&start);
    let crawled = crawl::crawl(&start).await;
    let hunter = match crate::credentials::read_credential(&format!("ai:{HUNTER_KEY}")) {
        Ok(Some(key)) => Some(hunter::domain_search(&domain, &key).await),
        Ok(None) => None,
        Err(e) => {
            log::warn!("[company_contacts] hunter key unreadable: {e}");
            None
        }
    };
    assemble(&domain, crawled.pages, crawled.warnings, hunter)
}

#[cfg(test)]
mod tests;
