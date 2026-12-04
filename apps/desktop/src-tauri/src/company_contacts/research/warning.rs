//! Stable, translatable warning codes for a research run. The renderer owns the
//! wording; `source` and `detail` are untranslated diagnostics. A failed source
//! is always one of these, never a failed run.

use serde::{Deserialize, Serialize};

use crate::company_contacts::lookup::{FetchError, LookupWarning, LookupWarningCode as L};

/// Serialized camelCase; mirrored by `ResearchWarningCode` in the shared contract.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum ResearchWarningCode {
    TimeBudget,
    PortNotAllowed,
    RobotsDisallowed,
    RobotsUnreadable,
    PageFailed,
    InvalidWebsite,
    SourceTimedOut,
    SourceFailed,
    RateLimited,
    AmbiguousMatch,
    BriefNoProvider,
    BriefTimedOut,
    BriefFailed,
    FitNoProvider,
    FitNoResume,
    FitTimedOut,
    FitFailed,
    /// A code from a newer version (backup or sync): kept readable, never shown.
    #[serde(other)]
    Unknown,
}

/// A code plus optional source label and diagnostic detail.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ResearchWarning {
    pub code: ResearchWarningCode,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub source: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub detail: Option<String>,
}

impl ResearchWarning {
    pub(crate) fn new(code: ResearchWarningCode) -> Self {
        Self {
            code,
            source: None,
            detail: None,
        }
    }

    pub(crate) fn source(mut self, source: impl Into<String>) -> Self {
        self.source = Some(source.into());
        self
    }

    pub(crate) fn detail(mut self, detail: impl Into<String>) -> Self {
        self.detail = Some(detail.into());
        self
    }
}

impl ResearchWarning {
    /// A failed HTTP source: a rate-limit answer is its own code.
    pub(crate) fn fetch(label: &str, e: &FetchError) -> Self {
        match e {
            FetchError::Status(403 | 429) => {
                Self::new(ResearchWarningCode::RateLimited).source(label)
            }
            FetchError::Timeout => Self::new(ResearchWarningCode::SourceTimedOut).source(label),
            FetchError::Status(s) => Self::new(ResearchWarningCode::SourceFailed)
                .source(label)
                .detail(format!("HTTP {s}")),
            FetchError::Other(m) => Self::new(ResearchWarningCode::SourceFailed)
                .source(label)
                .detail(m.clone()),
        }
    }
}

/// The crawl and Wikidata share the contact lookup's warnings; the contact-only
/// codes cannot occur here and fold into `sourceFailed`.
impl From<LookupWarning> for ResearchWarning {
    fn from(w: LookupWarning) -> Self {
        use ResearchWarningCode as R;
        let code = match w.code {
            L::TimeBudget => R::TimeBudget,
            L::PortNotAllowed => R::PortNotAllowed,
            L::RobotsDisallowed => R::RobotsDisallowed,
            L::RobotsUnreadable => R::RobotsUnreadable,
            L::PageFailed => R::PageFailed,
            L::InvalidWebsite => R::InvalidWebsite,
            L::SourceTimedOut => R::SourceTimedOut,
            L::RateLimited => R::RateLimited,
            L::AmbiguousMatch => R::AmbiguousMatch,
            _ => R::SourceFailed,
        };
        Self {
            code,
            source: w.source,
            detail: w.detail,
        }
    }
}
