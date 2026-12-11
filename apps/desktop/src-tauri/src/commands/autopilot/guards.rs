//! Save-time and run-time guards for an autopilot's `dateFilter` and its base résumés (#1492, ADR-055).

use tauri::{AppHandle, Manager};

use crate::autopilot::BaseResumes;
use crate::error::{AppError, AppResult};
use crate::scraping::types::{is_known_date_filter, DATE_FILTER_OPTIONS};

/// Refuse a `dateFilter` outside the shared vocabulary instead of storing a value that silently
/// means "no date filter". `None` (any time) is valid.
pub(super) fn check_date_filter(date_filter: Option<&str>) -> AppResult<()> {
    match date_filter {
        Some(v) if !is_known_date_filter(v) => Err(AppError::Validation(format!(
            "invalid dateFilter; allowed values: {}",
            DATE_FILTER_OPTIONS.join(", ")
        ))),
        _ => Ok(()),
    }
}

/// The base résumés (ADR-055) a run scores against. Empty when the library has none with text,
/// or when the document store is not managed.
pub(super) fn base_resumes(app: &AppHandle) -> BaseResumes {
    app.try_state::<crate::documents::DocumentStore>()
        .map_or_else(BaseResumes::default, |docs| BaseResumes::load(&docs))
}

/// Warning for the create/update reply when a run would have no base résumé to score against.
pub(super) fn resume_warning(app: &AppHandle) -> Option<&'static str> {
    base_resumes(app).is_empty().then_some(NO_RESUME_WARNING)
}

pub(super) const NO_RESUME_WARNING: &str =
    "No base résumé: runs will score no job. Upload a résumé to your library first.";

#[cfg(test)]
mod tests;
