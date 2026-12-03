//! Company research: what is publicly known about one saved company, gathered
//! on demand from its own website, Wikidata, GDELT news and (only when its site
//! links one) its GitHub organisation, then cached in the company-contacts
//! store. Company facts only (ADR-011): no people profiling, no social or
//! review sites, no guessed addresses. The AI brief, the open-roles fetch and
//! the orchestration live in `commands::company_research`.

mod clean;
pub(crate) mod gdelt;
pub(crate) mod github;
mod store;
mod types;
mod warning;

pub use types::{
    Brief, CompanyResearch, Facts, Fit, GithubOrg, Hook, NewsItem, OpenRoles, Repo, Role,
};
pub use warning::{ResearchWarning, ResearchWarningCode};

pub(super) use store::put;

/// Research is a cache: a malformed or incompatible one (a newer version's
/// shape, a hand-edited bundle) reads as absent, so it can never fail the
/// import or sync of the contacts it rides with.
pub(super) fn lenient<'de, D: serde::Deserializer<'de>>(
    d: D,
) -> Result<Option<CompanyResearch>, D::Error> {
    use serde::Deserialize;
    Ok(serde_json::Value::deserialize(d)
        .ok()
        .and_then(|v| serde_json::from_value(v).ok()))
}

#[cfg(test)]
mod tests;
