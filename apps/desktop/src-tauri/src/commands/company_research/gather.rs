//! The network half of a research run: the site crawl, Wikidata facts and GDELT
//! news start together, then the open roles and the GitHub organisation are read
//! from the links the crawl found. Every source is bounded on its own and a
//! failure is a warning (never an error), so one dead source costs one section.

use std::future::Future;
use std::time::Duration;

use reqwest::Url;
use tokio::time::timeout;

use crate::error::AppResult;
use crate::scraping::ats_ref::extract_ats_ref;

use super::identity::Identity;
use super::roles;
use crate::company_contacts::lookup::{
    crawl_site, is_root_site, lookup_facts, registrable_domain_of, FetchError, PageText, Site,
};
use crate::company_contacts::research::{
    gdelt, github, Facts, GithubOrg, NewsItem, OpenRoles, ResearchWarning as Warning,
    ResearchWarningCode as W,
};

/// The website crawl stops starting new pages after this.
const CRAWL_BUDGET: Duration = Duration::from_secs(40);
/// Every other source.
const SOURCE_BUDGET: Duration = Duration::from_secs(20);
/// GDELT is slow ([`gdelt::REQUEST_TIMEOUT`]); it runs beside the crawl, so this adds no wall time.
const NEWS_BUDGET: Duration = Duration::from_secs(30);
const _: () = assert!(NEWS_BUDGET.as_secs() > gdelt::REQUEST_TIMEOUT.as_secs());

#[derive(Default)]
pub(super) struct Gathered {
    pub pages: Vec<PageText>,
    pub facts: Option<Facts>,
    pub news: Vec<NewsItem>,
    pub github: Option<GithubOrg>,
    pub roles: Option<OpenRoles>,
    pub warnings: Vec<Warning>,
    pub site_language: Option<String>,
}

/// One source under [`SOURCE_BUDGET`]; running out of time is just a warning.
pub(super) async fn bounded<T: Default>(
    label: &str,
    f: impl Future<Output = (T, Vec<Warning>)>,
) -> (T, Vec<Warning>) {
    bounded_for(SOURCE_BUDGET, label, f).await
}

async fn bounded_for<T: Default>(
    budget: Duration,
    label: &str,
    f: impl Future<Output = (T, Vec<Warning>)>,
) -> (T, Vec<Warning>) {
    timeout(budget, f).await.unwrap_or_else(|_| {
        (
            T::default(),
            vec![Warning::new(W::SourceTimedOut).source(label)],
        )
    })
}

/// The domain Wikidata is asked about: only for a bare-domain website, as in the
/// contact lookup (`jobs.lever.co/acme` would match the platform, not the company).
fn facts_domain(website: &Url) -> Option<String> {
    is_root_site(website)
        .then(|| registrable_domain_of(website.as_str()))
        .flatten()
}

async fn facts_stage(domain: Option<String>) -> (Option<Facts>, Vec<Warning>) {
    let Some(domain) = domain else {
        return (None, Vec::new());
    };
    let (facts, warnings) = lookup_facts(&domain).await;
    let facts = facts.map(|f| Facts {
        wikidata_url: f.item_url,
        founded_year: f.founded_year,
        employees: f.employees,
        industries: f.industries,
        parent: f.parent,
    });
    (facts, warnings.into_iter().map(Warning::from).collect())
}

fn news_outcome(r: Result<Vec<NewsItem>, FetchError>) -> (Vec<NewsItem>, Vec<Warning>) {
    match r {
        Ok(news) => (news, Vec::new()),
        Err(e) => (Vec::new(), vec![Warning::fetch("GDELT", &e)]),
    }
}

async fn news_stage(company: &str) -> (Vec<NewsItem>, Vec<Warning>) {
    news_outcome(gdelt::fetch(company).await)
}

fn roles_outcome(ats: &str, r: AppResult<OpenRoles>) -> (Option<OpenRoles>, Vec<Warning>) {
    match r {
        Ok(found) => (Some(found), Vec::new()),
        Err(e) => (
            None,
            vec![Warning::new(W::SourceFailed)
                .source(ats)
                .detail(e.to_string())],
        ),
    }
}

async fn roles_stage(links: &[Url], who: &Identity) -> (Option<OpenRoles>, Vec<Warning>) {
    let Some((board, link)) = roles::find_board(links, |slug| who.accepts(slug)) else {
        return (None, Vec::new());
    };
    roles_outcome(&board.ats, roles::fetch(&board, link).await)
}

fn github_outcome(r: Result<Option<GithubOrg>, FetchError>) -> (Option<GithubOrg>, Vec<Warning>) {
    match r {
        Ok(org) => (org, Vec::new()),
        Err(e) => (None, vec![Warning::fetch("GitHub", &e)]),
    }
}

async fn github_stage(links: &[Url], who: &Identity) -> (Option<GithubOrg>, Vec<Warning>) {
    let Some(login) = github::org_login(links, |l| who.accepts(l)) else {
        return (None, Vec::new());
    };
    github_outcome(github::fetch(&login).await)
}

/// Off-site links always worth keeping through the link cap: a job board or a GitHub account.
fn keep_link(u: &Url) -> bool {
    extract_ats_ref(u.as_str()).is_some()
        || github::org_login(std::slice::from_ref(u), |_| true).is_some()
}

/// Gather everything about the company at `website`. Never fails.
pub(super) async fn run(website: &Url, company: &str) -> Gathered {
    let domain = facts_domain(website);
    let who = Identity::new(company, website);
    let crawl_deadline = std::time::Instant::now() + CRAWL_BUDGET;
    let (site, facts, news) = tokio::join!(
        crawl_site(website, crawl_deadline, keep_link),
        bounded("Wikidata", facts_stage(domain)),
        bounded_for(NEWS_BUDGET, "GDELT", news_stage(company)),
    );
    let Site {
        pages,
        links,
        warnings,
        lang,
    } = site;
    let (roles, github) = tokio::join!(
        bounded("job board", roles_stage(&links, &who)),
        bounded("GitHub", github_stage(&links, &who)),
    );
    let mut all: Vec<Warning> = warnings.into_iter().map(Warning::from).collect();
    all.extend(facts.1);
    all.extend(news.1);
    all.extend(roles.1);
    all.extend(github.1);
    Gathered {
        pages,
        facts: facts.0,
        news: news.0,
        github: github.0,
        roles: roles.0,
        warnings: all,
        site_language: lang,
    }
}

#[cfg(test)]
mod tests;
