//! `company_overview` / `company_website_suggest`: everything the app knows about
//! one company by NAME, joined at read time over the stores' own reads
//! (applications, Jobs postings, outreach, watched boards, the saved company).
//! No master table and no extra queries on the other stores; the identity rule
//! lives in [`join`]. Company facts only (ADR-011). Request/response, read-only
//! except for the Wikidata request of the website suggestion.

mod join;
mod types;
mod website;

use parking_lot::Mutex;
use tauri::{AppHandle, Manager};

pub use self::types::{CompanyOverview, WebsiteSuggestions};
use crate::applications::ApplicationStore;
use crate::company_contacts::CompanyContactStore;
use crate::discovered::{DiscoveredCompany, DiscoveredCompanyStore};
use crate::error::{AppError, AppResult};
use crate::postings::PostingsCache;
use crate::referrals::ReferralStore;

const MAX_NAME_CHARS: usize = 200;
/// Rows asked of the watched-boards search per key.
const DISCOVERED_LIMIT: u32 = 100;

fn clean_name(name: &str) -> AppResult<String> {
    let name = name.trim();
    if name.is_empty() || name.chars().count() > MAX_NAME_CHARS {
        return Err(AppError::Validation(
            "Company name is empty or too long".into(),
        ));
    }
    Ok(name.to_string())
}

/// Boards the company is on: one search per key (and its hyphenated form, the
/// shape of a slug), merged by `(ats, slug)`.
fn discovered_in(store: &DiscoveredCompanyStore, keys: &[String]) -> Vec<DiscoveredCompany> {
    let mut out: Vec<DiscoveredCompany> = Vec::new();
    for key in keys {
        for q in [key.clone(), key.replace(' ', "-")] {
            for d in store.search(&q, DISCOVERED_LIMIT) {
                if !out
                    .iter()
                    .any(|o| o.ats_kind == d.ats_kind && o.slug == d.slug)
                {
                    out.push(d);
                }
            }
        }
    }
    out
}

fn discovered_for(app: &AppHandle, keys: &[String]) -> Vec<DiscoveredCompany> {
    app.try_state::<DiscoveredCompanyStore>()
        .map(|store| discovered_in(&store, keys))
        .unwrap_or_default()
}

/// The postings of the live Jobs cache that are this company's, read under one
/// short lock without copying the rest of the cache.
fn postings_for(app: &AppHandle, known: &join::Known) -> Vec<join::PostingHit> {
    let Some(cache) = app.try_state::<Mutex<PostingsCache>>() else {
        return Vec::new();
    };
    let guard = cache.lock();
    let hits = guard
        .get_all()
        .iter()
        .filter_map(|p| join::posting(p, known));
    hits.collect()
}

/// The blocking half: every store read, then the join.
fn read(app: &AppHandle, name: &str) -> AppResult<(CompanyOverview, Vec<String>)> {
    let saved = app
        .try_state::<CompanyContactStore>()
        .ok_or_else(|| AppError::Storage("Company contacts store is unavailable".into()))?
        .list()?;
    let known = join::identify(name, &saved)
        .ok_or_else(|| AppError::Validation("Company name is empty or too long".into()))?;
    let apps = app.try_state::<ApplicationStore>().map(|s| s.list());
    let referrals = app.try_state::<ReferralStore>().map(|s| s.list());
    let apps = apps.unwrap_or_default();
    let postings = postings_for(app, &known);
    let links = join::apply_links(&known, &apps, &postings);
    let overview = join::build(
        name,
        &known,
        &apps,
        &referrals.unwrap_or_default(),
        &discovered_for(app, &known.keys),
        postings,
    );
    Ok((overview, links))
}

async fn read_blocking(app: AppHandle, name: String) -> AppResult<(CompanyOverview, Vec<String>)> {
    tokio::task::spawn_blocking(move || read(&app, &name))
        .await
        .unwrap_or_else(|_| {
            Err(AppError::message(
                "company overview task stopped unexpectedly",
            ))
        })
}

/// Applications, Jobs postings, outreach rows and watched boards of the company
/// called `name`, plus its saved record when it has one.
#[tauri::command]
pub async fn company_overview(app: AppHandle, name: String) -> AppResult<CompanyOverview> {
    Ok(read_blocking(app, clean_name(&name)?).await?.0)
}

/// Candidate websites for a company that has none. Empty (and no request) when
/// the company already has a saved website.
#[tauri::command]
pub async fn company_website_suggest(
    app: AppHandle,
    name: String,
) -> AppResult<WebsiteSuggestions> {
    let name = clean_name(&name)?;
    let (overview, links) = read_blocking(app, name.clone()).await?;
    if overview.website.is_some() {
        return Ok(WebsiteSuggestions {
            suggestions: Vec::new(),
            warnings: Vec::new(),
        });
    }
    let links: Vec<&str> = links.iter().map(String::as_str).collect();
    let (suggestions, warnings) = website::suggest(&name, &links).await;
    Ok(WebsiteSuggestions {
        suggestions,
        warnings,
    })
}

#[cfg(test)]
mod tests;
