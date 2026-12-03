//! The one boundary every [`CompanyResearch`] crosses before it is stored,
//! returned or restored (CWE-770): text is stripped of invisible characters,
//! whitespace-collapsed and cut to a byte cap; links must be http(s) and are
//! dropped, never truncated; every list has a length cap. Idempotent, so a
//! run, a backup restore and a sync receive all go through the same function.

use super::{
    Brief, CompanyResearch, Facts, Fit, GithubOrg, Hook, NewsItem, OpenRoles, Repo,
    ResearchWarningCode, Role,
};
use crate::company_contacts::clamp_to;
use crate::company_contacts::lookup::is_invisible;

const NAME_BYTES: usize = 200;
const TEXT_BYTES: usize = 1000;
const URL_BYTES: usize = 1000;
const LIST_ITEMS: usize = 10;
const MAX_PAGES: usize = 10;
const MAX_ROLES: usize = 20;
const MAX_NEWS: usize = 5;
const MAX_REPOS: usize = 5;
const MAX_HOOKS: usize = 3;
const MAX_WARNINGS: usize = 20;

pub(super) fn text(s: &str, max: usize) -> String {
    let s: String = s.chars().filter(|c| !is_invisible(*c)).collect();
    let s = s.split_whitespace().collect::<Vec<_>>().join(" ");
    clamp_to(&s, max).trim_end().to_string()
}

fn name(s: &str) -> String {
    text(s, NAME_BYTES)
}

/// An http(s) link within the cap, stored in its normalized parsed form; `None`
/// for anything else, including a link with credentials (a cut link is a
/// different link).
fn url(s: &str) -> Option<String> {
    let s = s.trim();
    if s.len() > URL_BYTES {
        return None;
    }
    let u = reqwest::Url::parse(s).ok()?;
    let plain =
        matches!(u.scheme(), "http" | "https") && u.username().is_empty() && u.password().is_none();
    (plain && u.as_str().len() <= URL_BYTES).then(|| u.to_string())
}

fn list(items: Vec<String>, max_items: usize) -> Vec<String> {
    items
        .iter()
        .map(|s| name(s))
        .filter(|s| !s.is_empty())
        .take(max_items)
        .collect()
}

fn brief(b: Brief) -> Brief {
    Brief {
        summary: text(&b.summary, TEXT_BYTES),
        products: list(b.products, LIST_ITEMS),
        customers: list(b.customers, LIST_ITEMS),
        tech_stack: list(b.tech_stack, LIST_ITEMS),
        values: list(b.values, LIST_ITEMS),
        locations: list(b.locations, LIST_ITEMS),
        hooks: b
            .hooks
            .into_iter()
            .filter_map(|h| {
                let (t, u) = (text(&h.text, TEXT_BYTES), url(&h.source_url)?);
                (!t.is_empty()).then_some(Hook {
                    text: t,
                    source_url: u,
                })
            })
            .take(MAX_HOOKS)
            .collect(),
    }
}

fn fit(f: Fit) -> Fit {
    Fit {
        overlaps: list(f.overlaps, LIST_ITEMS),
        gaps: list(f.gaps, LIST_ITEMS),
        angle: text(&f.angle, TEXT_BYTES),
        resume_id: name(&f.resume_id),
    }
}

fn roles(o: OpenRoles) -> Option<OpenRoles> {
    let roles: Vec<Role> = o
        .roles
        .into_iter()
        .filter_map(|r| {
            let (title, u) = (name(&r.title), url(&r.url)?);
            (!title.is_empty()).then(|| Role {
                title,
                location: name(&r.location),
                url: u,
            })
        })
        .take(MAX_ROLES)
        .collect();
    let (ats, slug) = (name(&o.ats), name(&o.slug));
    (!ats.is_empty() && !slug.is_empty()).then(|| OpenRoles {
        ats,
        slug,
        board_url: url(&o.board_url).unwrap_or_default(),
        total: o.total.max(roles.len() as u32),
        roles,
    })
}

fn facts(f: Facts) -> Option<Facts> {
    Some(Facts {
        wikidata_url: url(&f.wikidata_url)?,
        founded_year: f.founded_year,
        employees: f.employees,
        industries: list(f.industries, LIST_ITEMS),
        parent: f.parent.map(|p| name(&p)).filter(|p| !p.is_empty()),
    })
}

fn news(n: Vec<NewsItem>) -> Vec<NewsItem> {
    n.into_iter()
        .filter_map(|i| {
            let (title, u) = (name(&i.title), url(&i.url)?);
            (!title.is_empty()).then(|| NewsItem {
                title,
                url: u,
                date: text(&i.date, 10),
                domain: name(&i.domain),
            })
        })
        .take(MAX_NEWS)
        .collect()
}

fn github(g: GithubOrg) -> Option<GithubOrg> {
    let repos = g
        .repos
        .into_iter()
        .filter_map(|r| {
            Some(Repo {
                name: name(&r.name),
                url: url(&r.url)?,
                description: text(&r.description, TEXT_BYTES),
                language: name(&r.language),
                pushed: text(&r.pushed, 10),
            })
        })
        .take(MAX_REPOS)
        .collect();
    Some(GithubOrg {
        login: name(&g.login),
        url: url(&g.url)?,
        description: text(&g.description, TEXT_BYTES),
        public_repos: g.public_repos,
        languages: list(g.languages, LIST_ITEMS),
        repos,
    })
}

impl CompanyResearch {
    /// This research with every text, link and list bounded (see the module doc).
    pub(crate) fn sanitized(self) -> Self {
        Self {
            fetched_at: self.fetched_at,
            website: url(&self.website).unwrap_or_default(),
            pages_visited: self
                .pages_visited
                .iter()
                .filter_map(|p| url(p))
                .take(MAX_PAGES)
                .collect(),
            brief: self.brief.map(brief),
            fit: self.fit.map(fit),
            open_roles: self.open_roles.and_then(roles),
            facts: self.facts.and_then(facts),
            ai_fetched_at: self.ai_fetched_at,
            site_language: self.site_language.filter(|l| {
                (2..=3).contains(&l.len()) && l.bytes().all(|b| b.is_ascii_lowercase())
            }),
            news: news(self.news),
            github: self.github.and_then(github),
            warnings: self
                .warnings
                .into_iter()
                .filter(|w| w.code != ResearchWarningCode::Unknown)
                .map(|mut w| {
                    w.source = w.source.map(|s| name(&s));
                    w.detail = w.detail.map(|d| name(&d));
                    w
                })
                .take(MAX_WARNINGS)
                .collect(),
        }
    }
}
