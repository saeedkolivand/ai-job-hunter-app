//! Wire and storage shape of one company's research (`company_research_run` /
//! `company_research_get`). The same JSON is stored in `company_research.data`,
//! carried in backups and sync, and mirrored by `CompanyResearch` in the shared
//! contract. Every part is optional: a source that failed or was not applicable
//! is `None` / empty and explained by a [`super::ResearchWarning`].

use serde::{Deserialize, Serialize};

use super::ResearchWarning;

impl CompanyResearch {
    /// A degraded run (no brief, or no fit) must not destroy a good cached
    /// result: fill the gaps from `old`, keep this run's fresh data and warnings.
    pub(crate) fn keep_previous_ai(mut self, old: &CompanyResearch) -> Self {
        let mut carried = false;
        if self.brief.is_none() && old.brief.is_some() {
            self.brief.clone_from(&old.brief);
            carried = true;
        }
        if self.fit.is_none() && old.fit.is_some() {
            self.fit.clone_from(&old.fit);
            carried = true;
        }
        if carried {
            self.ai_fetched_at = Some(old.ai_fetched_at.unwrap_or(old.fetched_at));
        }
        self
    }
}

/// A concrete email opener grounded in one fetched page.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Hook {
    pub text: String,
    /// The page the opener came from (picked by page index, never model output).
    pub source_url: String,
}

/// What the company says about itself, condensed by one AI call.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Brief {
    pub summary: String,
    #[serde(default)]
    pub products: Vec<String>,
    #[serde(default)]
    pub customers: Vec<String>,
    #[serde(default)]
    pub tech_stack: Vec<String>,
    #[serde(default)]
    pub values: Vec<String>,
    #[serde(default)]
    pub locations: Vec<String>,
    #[serde(default)]
    pub hooks: Vec<Hook>,
}

/// The brief and open roles compared with the user's résumé.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Fit {
    #[serde(default)]
    pub overlaps: Vec<String>,
    #[serde(default)]
    pub gaps: Vec<String>,
    /// One sentence on how the candidate could position themselves.
    pub angle: String,
    /// The document the comparison used.
    #[serde(default)]
    pub resume_id: String,
}

/// One open position from the company's job board.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Role {
    pub title: String,
    #[serde(default)]
    pub location: String,
    pub url: String,
}

/// Open roles of a job board linked from the company's own site.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenRoles {
    /// Board registry id (e.g. `greenhouse`); with `slug` it is what "Watch" stars.
    pub ats: String,
    pub slug: String,
    /// The link on the company's site that revealed the board.
    pub board_url: String,
    /// How many roles the board listed (the list below is capped).
    pub total: u32,
    pub roles: Vec<Role>,
}

/// Wikidata facts of the item matched by the company's website.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Facts {
    pub wikidata_url: String,
    #[serde(default)]
    pub founded_year: Option<u32>,
    #[serde(default)]
    pub employees: Option<u64>,
    #[serde(default)]
    pub industries: Vec<String>,
    #[serde(default)]
    pub parent: Option<String>,
}

/// One recent news article that mentions the company by name.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NewsItem {
    pub title: String,
    pub url: String,
    /// `YYYY-MM-DD`, empty when the source gave none.
    #[serde(default)]
    pub date: String,
    pub domain: String,
}

/// A recently pushed public repository of the GitHub organisation.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Repo {
    pub name: String,
    pub url: String,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub language: String,
    /// `YYYY-MM-DD` of the last push.
    #[serde(default)]
    pub pushed: String,
}

/// The GitHub organisation linked from the company's own site.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GithubOrg {
    pub login: String,
    pub url: String,
    #[serde(default)]
    pub description: String,
    pub public_repos: u32,
    /// Languages of the recent repositories, most used first.
    #[serde(default)]
    pub languages: Vec<String>,
    pub repos: Vec<Repo>,
}

/// Everything one research run found about a company.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CompanyResearch {
    /// Epoch ms of the run.
    pub fetched_at: u64,
    pub website: String,
    pub pages_visited: Vec<String>,
    #[serde(default)]
    pub brief: Option<Brief>,
    #[serde(default)]
    pub fit: Option<Fit>,
    #[serde(default)]
    pub open_roles: Option<OpenRoles>,
    #[serde(default)]
    pub facts: Option<Facts>,
    #[serde(default)]
    pub news: Vec<NewsItem>,
    #[serde(default)]
    pub github: Option<GithubOrg>,
    #[serde(default)]
    pub warnings: Vec<ResearchWarning>,
    /// Set when this run produced no brief or fit and the ones shown were kept
    /// from an earlier run: the epoch ms they were generated (the other
    /// sections are fresh as of `fetched_at`).
    #[serde(default)]
    pub ai_fetched_at: Option<u64>,
    /// Primary language subtag of the company site's home page (`de`), `None`
    /// when unreadable or in research cached before this field existed.
    #[serde(default)]
    pub site_language: Option<String>,
}
