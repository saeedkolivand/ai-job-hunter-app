//! Website candidates for a company that has none: the host of its own apply
//! links when that host is not a job board, and the official site of the one
//! Wikidata item whose label is exactly the company name. A suggestion only; the
//! user confirms before anything is saved or researched.

use std::collections::HashSet;
use std::time::Duration;

use reqwest::Url;

use super::types::{SuggestionSource, WebsiteSuggestion};
use crate::commands::company_research::identity::Identity;
use crate::company_contacts::lookup::{
    lookup_official_sites, registrable_domain_of, LookupWarning, LookupWarningCode,
};
use crate::company_contacts::research::ResearchWarning;
use crate::contact_profile::is_job_board;
use crate::scraping::ats_ref::extract_ats_ref;

/// Suggestions returned.
pub(super) const MAX_SUGGESTIONS: usize = 3;
/// The Wikidata request has its own 8 s timeout; this is the backstop.
const WIKIDATA_BUDGET: Duration = Duration::from_secs(15);

/// `https://registrable-domain` of an apply link, unless the link is on a job
/// board or an ATS, or its domain has nothing to do with the company's name
/// (an aggregator that carries the company's postings).
fn company_site(link: &str, name: &Identity) -> Option<(String, String)> {
    let url = Url::parse(link).ok()?;
    if !matches!(url.scheme(), "http" | "https") || is_job_board(link) {
        return None;
    }
    if extract_ats_ref(link).is_some() {
        return None;
    }
    let domain = registrable_domain_of(url.as_str())?;
    let label = domain.split('.').next()?;
    name.accepts(label)
        .then(|| (domain.clone(), format!("{}://{domain}", url.scheme())))
}

/// Company sites behind `links`, most frequent first (then first seen).
pub(super) fn apply_url_sites(company: &str, links: &[&str]) -> Vec<String> {
    let name = Identity::named(company);
    let mut found: Vec<(String, String, usize)> = Vec::new();
    for (domain, site) in links.iter().filter_map(|l| company_site(l, &name)) {
        match found.iter_mut().find(|(d, _, _)| *d == domain) {
            Some((_, _, n)) => *n += 1,
            None => found.push((domain, site, 1)),
        }
    }
    found.sort_by_key(|(_, _, n)| std::cmp::Reverse(*n));
    found.into_iter().map(|(_, site, _)| site).collect()
}

/// Both sources merged: one per registrable domain, at most [`MAX_SUGGESTIONS`],
/// apply-link sites first.
pub(super) fn merge(apply: Vec<String>, wikidata: Vec<String>) -> Vec<WebsiteSuggestion> {
    let mut seen = HashSet::new();
    let tagged = apply
        .into_iter()
        .map(|u| (u, SuggestionSource::ApplyUrl))
        .chain(
            wikidata
                .into_iter()
                .map(|u| (u, SuggestionSource::Wikidata)),
        );
    tagged
        .filter(|(url, _)| registrable_domain_of(url).is_some_and(|d| seen.insert(d)))
        .take(MAX_SUGGESTIONS)
        .map(|(url, source)| WebsiteSuggestion { url, source })
        .collect()
}

/// Suggestions for `company` given the apply links of its postings and
/// applications. Wikidata is asked only when the links did not fill the list.
/// Never fails: a problem is a warning.
pub(super) async fn suggest(
    company: &str,
    links: &[&str],
) -> (Vec<WebsiteSuggestion>, Vec<ResearchWarning>) {
    let apply = apply_url_sites(company, links);
    if apply.len() >= MAX_SUGGESTIONS {
        return (merge(apply, Vec::new()), Vec::new());
    }
    let (sites, warnings) = tokio::time::timeout(WIKIDATA_BUDGET, lookup_official_sites(company))
        .await
        .unwrap_or_else(|_| {
            (
                Vec::new(),
                vec![LookupWarning::new(LookupWarningCode::SourceTimedOut).source("Wikidata")],
            )
        });
    (
        merge(apply, sites),
        warnings.into_iter().map(ResearchWarning::from).collect(),
    )
}

#[cfg(test)]
mod tests;
