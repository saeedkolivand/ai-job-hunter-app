//! `company_research_run` / `company_research_get` / `company_research_translate_brief`: on-demand research of one
//! saved company (its own site, open roles, Wikidata, GDELT news, GitHub org,
//! an AI brief and a résumé fit), cached in the company-contacts store.
//! Request/response only (no events), bounded by [`OVERALL_TIMEOUT`]; every
//! source is best-effort and reports through typed warnings. ADR-011: company
//! facts only. Nothing here logs page text, résumé text or model output.

mod ai;
mod flight;
mod gather;
pub(crate) mod identity;
mod roles;

use std::sync::Arc;
use std::time::Duration;

use reqwest::Url;
use tauri::{AppHandle, Manager};
use tokio::time::Instant;

use self::gather::Gathered;
use super::company_contacts::with_store;
use super::page_text_ai::{ask_json, page_text_completer};
use crate::company_contacts::research::{
    Brief, CompanyResearch, ResearchWarning, ResearchWarningCode as W,
};
use crate::company_contacts::Company;
use crate::db::now_ms;
use crate::documents::DocumentStore;
use crate::error::{AppError, AppResult};
use crate::observability::sanitize_reason;

/// Backstop only: the crawl, each source and the AI stage keep their own, shorter, budgets.
const OVERALL_TIMEOUT: Duration = Duration::from_secs(120);
/// One translation call, provider probe included.
const TRANSLATE_TIMEOUT: Duration = Duration::from_secs(60);
/// Kept clear of the backstop so the AI stage can never push past it.
const AI_MARGIN: Duration = Duration::from_secs(3);

/// Longest `resume_id` accepted from the renderer; anything longer is ignored.
const MAX_RESUME_ID: usize = 200;

/// `resume_id` when it names an existing document, else the default document.
fn resume_from(store: &DocumentStore, resume_id: Option<&str>) -> Option<ai::Resume> {
    let wanted = resume_id
        .map(str::trim)
        .filter(|i| !i.is_empty() && i.len() <= MAX_RESUME_ID);
    let doc = wanted
        .and_then(|id| store.get(id))
        .or_else(|| store.default_document())?;
    Some(ai::Resume {
        id: doc.id,
        text: doc.text,
    })
}

async fn resume_for(app: &AppHandle, resume_id: Option<String>) -> Option<ai::Resume> {
    let app = app.clone();
    tokio::task::spawn_blocking(move || {
        let store = app.try_state::<DocumentStore>()?;
        resume_from(&store, resume_id.as_deref())
    })
    .await
    .ok()
    .flatten()
}

/// The two AI calls over what was gathered; the brief gates the fit.
async fn ai_stage(
    app: &AppHandle,
    company: &str,
    g: &Gathered,
    resume_id: Option<String>,
    deadline: Instant,
) -> (
    Option<crate::company_contacts::research::Brief>,
    Option<crate::company_contacts::research::Fit>,
    Vec<ResearchWarning>,
) {
    // Nothing to summarise: no provider probe, no call, no warning.
    if g.pages.iter().all(|p| p.text.trim().is_empty()) {
        return (None, None, Vec::new());
    }
    let completer = match page_text_completer(app, deadline).await {
        Ok(c) => c.map(Arc::new),
        Err(e) => {
            let w = ResearchWarning::new(W::BriefFailed).detail(sanitize_reason(&e.to_string()));
            return (None, None, vec![w]);
        }
    };
    let ask = |tokens: u32| {
        completer.clone().map(|c| {
            move |system: String, user: String| {
                let c = c.clone();
                async move { ask_json(&c, system, user, tokens).await }
            }
        })
    };
    let (brief, mut warnings) = ai::brief(&g.pages, company, deadline, ask(ai::BRIEF_TOKENS)).await;
    let Some(b) = brief.as_ref() else {
        return (None, None, warnings);
    };
    let resume = resume_for(app, resume_id).await;
    let open = g.roles.as_ref().map_or(&[][..], |o| o.roles.as_slice());
    let (fit, w) = ai::fit(b, open, resume.as_ref(), deadline, ask(ai::FIT_TOKENS)).await;
    warnings.extend(w);
    (brief, fit, warnings)
}

async fn build(
    app: &AppHandle,
    company: &Company,
    website: &Url,
    resume_id: Option<String>,
    deadline: Instant,
) -> CompanyResearch {
    let g = gather::run(website, &company.name).await;
    let (brief, fit, ai_warnings) = ai_stage(app, &company.name, &g, resume_id, deadline).await;
    let mut warnings = g.warnings;
    warnings.extend(ai_warnings);
    CompanyResearch {
        fetched_at: now_ms(),
        website: company.website.clone(),
        pages_visited: g.pages.iter().map(|p| p.url.clone()).collect(),
        brief,
        fit,
        open_roles: g.roles,
        facts: g.facts,
        news: g.news,
        github: g.github,
        warnings,
        ai_fetched_at: None,
        site_language: g.site_language,
    }
}

/// One line per run: which parts came back and how long it took. Counts only.
fn log_run(r: &CompanyResearch, started: Instant) {
    log::info!(
        "[company_research] pages={} brief={} fit={} roles={} facts={} news={} github={} warnings={} ms={}",
        r.pages_visited.len(),
        r.brief.is_some(),
        r.fit.is_some(),
        r.open_roles.as_ref().map_or(0, |o| o.roles.len()),
        r.facts.is_some(),
        r.news.len(),
        r.github.is_some(),
        r.warnings.len(),
        started.elapsed().as_millis()
    );
}

/// The cached research of a company, `None` if it was never run.
#[tauri::command]
pub async fn company_research_get(
    app: AppHandle,
    company_id: i64,
) -> AppResult<Option<CompanyResearch>> {
    with_store(app, move |s| s.research(company_id)).await
}

/// The cached brief translated into `language` by the active AI provider; not stored.
/// Rejects without a cached brief or a usable provider. Hook links are kept.
#[tauri::command]
pub async fn company_research_translate_brief(
    app: AppHandle,
    company_id: i64,
    language: String,
) -> AppResult<Brief> {
    let brief = with_store(app.clone(), move |s| s.research(company_id))
        .await?
        .and_then(|r| r.brief)
        .ok_or_else(|| AppError::Validation("There is no brief to translate".into()))?;
    let deadline = Instant::now() + TRANSLATE_TIMEOUT;
    let c = page_text_completer(&app, deadline)
        .await?
        .ok_or_else(|| AppError::Config("No AI provider is available".into()))?;
    ai::translate_brief(&brief, &language, deadline, |system, user| async move {
        ask_json(&c, system, user, ai::TRANSLATE_TOKENS).await
    })
    .await
}

/// Research a saved company now and cache the result (a refresh overwrites; a
/// degraded run keeps the stored brief/fit). `resume_id` picks the résumé the fit
/// compares; default = the default document. One run per company at a time.
#[tauri::command]
pub async fn company_research_run(
    app: AppHandle,
    company_id: i64,
    resume_id: Option<String>,
) -> AppResult<CompanyResearch> {
    let _flight = flight::enter(company_id)?;
    let started = Instant::now();
    let result = run(&app, company_id, resume_id, started).await;
    match &result {
        Ok(stored) => log_run(stored, started),
        Err(e) => log::info!(
            "[company_research] failed code={} ms={}",
            e.code(),
            started.elapsed().as_millis()
        ),
    }
    result
}

async fn run(
    app: &AppHandle,
    company_id: i64,
    resume_id: Option<String>,
    started: Instant,
) -> AppResult<CompanyResearch> {
    let company = with_store(app.clone(), move |s| s.company(company_id)).await?;
    let website = super::company_contacts_lookup::validate(&company.website, &company.name)?;
    let website =
        Url::parse(&website).map_err(|_| AppError::Validation("Invalid website URL".into()))?;
    let deadline = started + OVERALL_TIMEOUT - AI_MARGIN;
    let research = tokio::time::timeout(
        OVERALL_TIMEOUT,
        build(app, &company, &website, resume_id, deadline),
    )
    .await
    .map_err(|_| AppError::Timeout("Company research took too long".into()))?;
    // The company may have been edited or replaced while the run was in flight:
    // never file research of one website under another.
    let researched = company.website.clone();
    with_store(app.clone(), move |s| {
        if s.company(company_id)?.website != researched {
            return Err(AppError::Validation(
                "The company changed while it was researched".into(),
            ));
        }
        s.put_research(company_id, &research)
    })
    .await
}

#[cfg(test)]
mod tests;
