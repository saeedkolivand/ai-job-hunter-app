//! The read-time join: which records of the other stores are this company. No
//! master table; a record matches when its company name normalizes
//! ([`normalize_company`]) to one of the company's keys. The keys are the asked
//! name plus the names of every saved company sharing a registrable website
//! domain with the matching saved company (a website outranks a spelling).

use std::collections::HashSet;

use serde_json::Value;

use super::types::{
    CompanyOverview, OverviewApplication, OverviewOutreach, OverviewPosting, OverviewWatched,
};
use crate::applications::Application;
use crate::company_contacts::lookup::registrable_domain_of;
use crate::company_contacts::{Company, SavedCompany};
use crate::contact_profile::is_job_board;
use crate::discovered::DiscoveredCompany;
use crate::referrals::ReferralContact;
use crate::scraping::cluster::normalize::normalize_company;

/// Rows kept per list.
pub(super) const MAX_ROWS: usize = 50;

/// Who the company is: its match keys and its saved record, if any.
pub(super) struct Known {
    pub keys: Vec<String>,
    pub saved: Option<Company>,
}

impl Known {
    fn matches(&self, company: &str) -> bool {
        let k = normalize_company(company);
        !k.is_empty() && self.keys.contains(&k)
    }
}

/// The registrable domain of a company's own site; none for a job-board or ATS
/// host, which many unrelated companies share.
fn site_domain(website: &str) -> Option<String> {
    if is_job_board(website) {
        return None;
    }
    registrable_domain_of(website)
}

/// `None` when `name` normalizes to nothing.
pub(super) fn identify(name: &str, saved: &[SavedCompany]) -> Option<Known> {
    let key = normalize_company(name);
    if key.is_empty() {
        return None;
    }
    let by_name = saved
        .iter()
        .map(|s| &s.company)
        .find(|c| normalize_company(&c.name) == key);
    let domain = by_name.and_then(|c| site_domain(&c.website));
    let mut keys = vec![key];
    for c in saved.iter().map(|s| &s.company) {
        let same_site = domain.is_some() && site_domain(&c.website) == domain;
        let k = normalize_company(&c.name);
        if same_site && !k.is_empty() && !keys.contains(&k) {
            keys.push(k);
        }
    }
    Some(Known {
        keys,
        saved: by_name.cloned(),
    })
}

/// A posting of the company, with the spelling it used.
pub(super) struct PostingHit {
    pub row: OverviewPosting,
    pub company: String,
}

/// The overview row of a cached posting (a JSON object), if it is this company's.
pub(super) fn posting(p: &Value, known: &Known) -> Option<PostingHit> {
    let text = |k: &str| p.get(k).and_then(Value::as_str).unwrap_or_default();
    let company = text("company");
    if !known.matches(company) {
        return None;
    }
    Some(PostingHit {
        company: company.to_string(),
        row: OverviewPosting {
            id: text("id").to_string(),
            url: text("url").to_string(),
            title: text("title").to_string(),
            location: Some(text("location"))
                .filter(|l| !l.is_empty())
                .map(String::from),
            posted_at: p.get("postedAt").and_then(Value::as_i64),
            board: text("source").to_string(),
        },
    })
}

/// The most common spelling; the first one seen wins a tie.
fn display_name(spellings: &[&str], fallback: &str) -> String {
    let mut counts: Vec<(&str, usize)> = Vec::new();
    for s in spellings.iter().filter(|s| !s.trim().is_empty()) {
        match counts.iter_mut().find(|(name, _)| name == s) {
            Some((_, n)) => *n += 1,
            None => counts.push((s, 1)),
        }
    }
    let best = counts.iter().map(|(_, n)| *n).max().unwrap_or(0);
    counts
        .iter()
        .find(|(_, n)| *n == best)
        .map_or(fallback, |(name, _)| name)
        .trim()
        .to_string()
}

/// Every apply link of the company's applications and postings, uncapped
/// (unlike the displayed rows) and de-duplicated.
pub(super) fn apply_links(
    known: &Known,
    apps: &[Application],
    postings: &[PostingHit],
) -> Vec<String> {
    let mut seen = HashSet::new();
    apps.iter()
        .filter(|a| known.matches(&a.company))
        .map(|a| a.job_url.as_str())
        .chain(postings.iter().map(|p| p.row.url.as_str()))
        .filter(|u| !u.is_empty() && seen.insert(*u))
        .map(String::from)
        .collect()
}

/// Join the records already read from the stores. `discovered` may hold rows
/// that do not match: they are filtered here.
pub(super) fn build(
    asked: &str,
    known: &Known,
    apps: &[Application],
    referrals: &[ReferralContact],
    discovered: &[DiscoveredCompany],
    postings: Vec<PostingHit>,
) -> CompanyOverview {
    let apps: Vec<&Application> = apps.iter().filter(|a| known.matches(&a.company)).collect();
    let referrals: Vec<&ReferralContact> = referrals
        .iter()
        .filter(|r| known.matches(&r.company_name))
        .collect();
    let mut seen = HashSet::new();
    let postings: Vec<PostingHit> = postings
        .into_iter()
        .filter(|p| {
            seen.insert(if p.row.url.is_empty() {
                p.row.id.clone()
            } else {
                p.row.url.clone()
            })
        })
        .collect();
    let watched: Vec<&DiscoveredCompany> = discovered
        .iter()
        .filter(|d| {
            known.matches(&d.slug) || d.display_name.as_deref().is_some_and(|n| known.matches(n))
        })
        .collect();

    let spellings: Vec<&str> = known
        .saved
        .iter()
        .map(|c| c.name.as_str())
        .chain(apps.iter().map(|a| a.company.as_str()))
        .chain(referrals.iter().map(|r| r.company_name.as_str()))
        .chain(postings.iter().map(|p| p.company.as_str()))
        .chain(watched.iter().filter_map(|d| d.display_name.as_deref()))
        .collect();

    CompanyOverview {
        key: known.keys[0].clone(),
        display_name: display_name(&spellings, asked),
        saved_company_id: known.saved.as_ref().map(|c| c.id),
        website: known
            .saved
            .as_ref()
            .map(|c| c.website.clone())
            .filter(|w| !w.is_empty()),
        applications: apps
            .into_iter()
            .take(MAX_ROWS)
            .map(|a| OverviewApplication {
                id: a.id.clone(),
                title: a.title.clone(),
                status: a.status.as_id().to_string(),
                date: a.applied_at.unwrap_or(a.created_at),
                job_url: a.job_url.clone(),
            })
            .collect(),
        postings: postings.into_iter().take(MAX_ROWS).map(|p| p.row).collect(),
        outreach: referrals
            .into_iter()
            .take(MAX_ROWS)
            .map(|r| OverviewOutreach {
                id: r.id.clone(),
                name: r.person_name.clone(),
                role: r.person_role.clone(),
                status: r.status.clone(),
                job_url: r.job_url.clone(),
                purpose: r.purpose.clone(),
                recipient_email: r.recipient_email.clone(),
            })
            .collect(),
        watched: watched
            .into_iter()
            .take(MAX_ROWS)
            .map(|d| OverviewWatched {
                ats_kind: d.ats_kind.clone(),
                slug: d.slug.clone(),
                starred: d.starred,
            })
            .collect(),
    }
}

#[cfg(test)]
mod tests;
