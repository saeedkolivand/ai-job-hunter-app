//! The company's GitHub organisation, ONLY when its own website links to one:
//! never found by a name search, and a link to a personal account is dropped
//! (the `/orgs/` endpoint answers 404 for users). Public API, unauthenticated.

use std::collections::HashMap;

use reqwest::Url;
use serde::Deserialize;

use super::{GithubOrg, Repo};
use crate::company_contacts::lookup::{fetch_json, get, FetchError};

const API: &str = "https://api.github.com";
const ACCEPT: &str = "application/vnd.github+json";
const MAX_LANGUAGES: usize = 5;
/// Top-level `github.com/<x>` paths that are GitHub's own pages, not accounts.
const RESERVED: &[&str] = &[
    "about",
    "apps",
    "collections",
    "contact",
    "enterprise",
    "events",
    "explore",
    "features",
    "login",
    "marketplace",
    "new",
    "notifications",
    "orgs",
    "pricing",
    "pulls",
    "issues",
    "readme",
    "search",
    "security",
    "settings",
    "site",
    "sponsors",
    "team",
    "topics",
    "trending",
    "users",
    "why-github",
];

#[derive(Deserialize)]
struct OrgJson {
    login: String,
    html_url: String,
    #[serde(default)]
    description: Option<String>,
    #[serde(default)]
    public_repos: u32,
    #[serde(rename = "type", default)]
    kind: String,
}

#[derive(Deserialize)]
struct RepoJson {
    name: String,
    html_url: String,
    #[serde(default)]
    description: Option<String>,
    #[serde(default)]
    language: Option<String>,
    #[serde(default)]
    pushed_at: Option<String>,
}

/// A valid account name: 1-39 of `[A-Za-z0-9-]`, no edge hyphen. It is
/// interpolated into an API path, so nothing else may pass.
fn valid_login(s: &str) -> bool {
    (1..=39).contains(&s.len())
        && s.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-')
        && !s.starts_with('-')
        && !s.ends_with('-')
}

/// The organisation login from the first `github.com/<org>[/…]` link (also
/// `github.com/orgs/<org>`), in the site's link order, that `accept` approves
/// (the caller checks it belongs to the company).
pub(crate) fn org_login(links: &[Url], accept: impl Fn(&str) -> bool) -> Option<String> {
    links.iter().find_map(|u| {
        if !matches!(u.host_str()?, "github.com" | "www.github.com") {
            return None;
        }
        let mut seg = u.path_segments()?;
        let first = seg.next()?;
        let login = if first.eq_ignore_ascii_case("orgs") {
            seg.next()?
        } else if RESERVED.contains(&first.to_ascii_lowercase().as_str()) {
            return None;
        } else {
            first
        };
        (valid_login(login) && accept(login)).then(|| login.to_string())
    })
}

/// `2026-11-30` from an RFC 3339 timestamp.
fn day(ts: Option<&str>) -> String {
    ts.and_then(|t| t.get(..10)).unwrap_or_default().to_string()
}

fn map(org: OrgJson, repos: Vec<RepoJson>) -> GithubOrg {
    let mut counts: HashMap<&str, usize> = HashMap::new();
    for l in repos.iter().filter_map(|r| r.language.as_deref()) {
        *counts.entry(l).or_default() += 1;
    }
    let mut langs: Vec<(&str, usize)> = counts.into_iter().collect();
    langs.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(b.0)));
    GithubOrg {
        languages: langs
            .into_iter()
            .take(MAX_LANGUAGES)
            .map(|(l, _)| l.to_string())
            .collect(),
        login: org.login,
        url: org.html_url,
        description: org.description.unwrap_or_default(),
        public_repos: org.public_repos,
        repos: repos
            .into_iter()
            .map(|r| Repo {
                pushed: day(r.pushed_at.as_deref()),
                name: r.name,
                url: r.html_url,
                description: r.description.unwrap_or_default(),
                language: r.language.unwrap_or_default(),
            })
            .collect(),
    }
}

/// `Ok(None)` when `login` is not an organisation (404, or a user account).
pub(crate) async fn fetch(login: &str) -> Result<Option<GithubOrg>, FetchError> {
    let org =
        match fetch_json::<OrgJson>(get(&format!("{API}/orgs/{login}")).header("Accept", ACCEPT))
            .await
        {
            Ok(o) if o.kind.eq_ignore_ascii_case("Organization") => o,
            Ok(_) | Err(FetchError::Status(404)) => return Ok(None),
            Err(e) => return Err(e),
        };
    let repos = fetch_json::<Vec<RepoJson>>(
        get(&format!("{API}/orgs/{login}/repos?sort=pushed&per_page=5")).header("Accept", ACCEPT),
    )
    .await?;
    Ok(Some(map(org, repos)))
}

#[cfg(test)]
mod tests;
