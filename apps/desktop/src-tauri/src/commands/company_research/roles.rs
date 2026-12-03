//! Open roles: a job-board link found on the company's own site gives the
//! `(ats, slug)` through `extract_ats_ref`, and the EXISTING board scraper for
//! that ATS lists the postings (the same `Scraper::search` a watched company
//! gets in autopilot). No board code of its own.

use reqwest::Url;
use tokio_util::sync::CancellationToken;

use crate::company_contacts::research::{OpenRoles, Role};
use crate::error::{AppError, AppResult};
use crate::observability::sanitize_reason;
use crate::scraping::ats_ref::{extract_ats_ref, AtsRef};
use crate::scraping::boards;
use crate::scraping::types::{BoardSearchInput, JobPosting, ScrapeContext};

const MAX_ROLES: usize = 20;

/// The first link of `links` that points at a known ATS board whose slug
/// `accept` approves (the caller checks it belongs to the company), with that link.
pub(super) fn find_board(
    links: &[Url],
    accept: impl Fn(&str) -> bool,
) -> Option<(AtsRef, &Url)> {
    links
        .iter()
        .filter_map(|u| extract_ats_ref(u.as_str()).map(|r| (r, u)))
        .find(|(r, _)| accept(&r.slug))
}

fn roles_of(postings: Vec<JobPosting>) -> (u32, Vec<Role>) {
    let total = u32::try_from(postings.len()).unwrap_or(u32::MAX);
    let roles = postings
        .into_iter()
        .take(MAX_ROLES)
        .map(|p| Role {
            title: p.title,
            location: p.location.unwrap_or_default(),
            url: p.url,
        })
        .collect();
    (total, roles)
}

fn input_for(slug: &str) -> BoardSearchInput {
    BoardSearchInput {
        query: String::new(),
        location: None,
        amount: 100,
        pages: 1,
        provider_amount: None,
        date_filter: None,
        job_type: None,
        work_types: None,
        experience_level: None,
        easy_apply: None,
        actively_hiring: None,
        verified: None,
        sort_by: None,
        country_code: None,
        latitude: None,
        longitude: None,
        radius_km: None,
        companies: vec![slug.to_string()],
    }
}

/// The company's roles on `board` (a link on its site). The error text is
/// token-free (sanitized) and ends up as a warning detail.
pub(super) async fn fetch(board: &AtsRef, link: &Url) -> AppResult<OpenRoles> {
    let scraper =
        boards::get(&board.ats).ok_or_else(|| AppError::Validation("unknown job board".into()))?;
    let ctx = ScrapeContext {
        signal: CancellationToken::new(),
        on_progress: None,
        on_item: None,
        on_truncation: None,
        on_note: None,
    };
    let postings = scraper
        .search(input_for(&board.slug), ctx)
        .await
        .map_err(|e| AppError::Network(sanitize_reason(&e.to_string())))?;
    let (total, roles) = roles_of(postings);
    Ok(OpenRoles {
        ats: board.ats.clone(),
        slug: board.slug.clone(),
        board_url: link.to_string(),
        total,
        roles,
    })
}

#[cfg(test)]
mod tests;
