//! Stable, translatable warning codes for [`super::LookupResult`]. The renderer
//! owns the wording; `source` and `detail` are untranslated diagnostics.

use serde::Serialize;

/// One kind of non-fatal lookup problem. Serialized camelCase; mirrored by
/// `LookupWarningCode` in the shared contract.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum LookupWarningCode {
    TimeBudget,
    PortNotAllowed,
    RobotsDisallowed,
    RobotsUnreadable,
    PageFailed,
    ExtractionFailed,
    InvalidWebsite,
    SourceTimedOut,
    SourceFailed,
    KeyInvalid,
    RateLimited,
    AccessRefused,
    AmbiguousMatch,
    OfficersIncomplete,
    NamesNoProvider,
    NamesTimedOut,
    NamesFailed,
}

/// A warning: a code plus optional source label and diagnostic detail.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LookupWarning {
    pub code: LookupWarningCode,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub source: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub detail: Option<String>,
}

impl LookupWarning {
    pub(crate) fn new(code: LookupWarningCode) -> Self {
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
