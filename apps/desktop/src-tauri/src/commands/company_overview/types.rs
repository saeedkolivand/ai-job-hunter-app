//! Wire shapes of `company_overview` / `company_website_suggest`; mirrored by
//! `packages/shared/src/ipc/contracts/companyOverview.ts`.

use serde::Serialize;

use crate::company_contacts::research::ResearchWarning;

/// One application of the company.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OverviewApplication {
    pub id: String,
    pub title: String,
    /// The application status id (`saved`, `applied`, ...).
    pub status: String,
    /// Epoch ms: when it was applied, else when it was created.
    pub date: u64,
    pub job_url: String,
}

/// One job posting of the company currently in Jobs.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OverviewPosting {
    pub id: String,
    pub url: String,
    pub title: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub location: Option<String>,
    /// Epoch ms, when the board gave one.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub posted_at: Option<i64>,
    /// Board id the posting came from.
    pub board: String,
}

/// One outreach row (referral / recruiter / hiring-manager contact).
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OverviewOutreach {
    pub id: String,
    pub name: String,
    pub role: String,
    /// `draft` | `sent` | `replied`.
    pub status: String,
    /// Empty for a row without a posting.
    pub job_url: String,
    pub purpose: String,
    /// Cold-intro recipient address; `''` when unset.
    pub recipient_email: String,
}

/// A job board the company is known on (`discovered` store).
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OverviewWatched {
    pub ats_kind: String,
    pub slug: String,
    pub starred: bool,
}

/// Everything the app knows about one company, joined at read time.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CompanyOverview {
    /// The normalized name: what records are matched on.
    pub key: String,
    pub display_name: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub saved_company_id: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub website: Option<String>,
    pub applications: Vec<OverviewApplication>,
    pub postings: Vec<OverviewPosting>,
    pub outreach: Vec<OverviewOutreach>,
    pub watched: Vec<OverviewWatched>,
}

/// Where a suggested website came from.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum SuggestionSource {
    ApplyUrl,
    Wikidata,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WebsiteSuggestion {
    pub url: String,
    pub source: SuggestionSource,
}

/// Wire shape of `company_website_suggest`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WebsiteSuggestions {
    pub suggestions: Vec<WebsiteSuggestion>,
    pub warnings: Vec<ResearchWarning>,
}
