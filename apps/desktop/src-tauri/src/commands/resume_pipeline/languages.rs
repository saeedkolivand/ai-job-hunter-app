//! Hand the job analysis' language answer to the job it was read from (#1682).

use parking_lot::Mutex;
use tauri::{AppHandle, Manager};

use crate::language_req::JobLanguages;
use crate::pipeline::resume::types::JobAnalysis;
use crate::postings::PostingsCache;

/// The AI answer replaces the ingest-time detector for the job at `job_url`,
/// in the found-jobs store and the live postings cache. A run with no url (a
/// pasted posting) or an analysis that did not answer changes nothing.
pub(super) fn persist(app: &AppHandle, job_url: &str, analysis: &JobAnalysis) {
    let (Some(items), false) = (&analysis.languages, job_url.trim().is_empty()) else {
        return;
    };
    let languages = JobLanguages::from_ai(items.clone());
    let url = crate::applications::normalize_job_url(job_url);
    crate::commands::autopilot::store(app)
        .lock()
        .set_job_languages(&url, &languages);
    if let Some(cache) = app.try_state::<Mutex<PostingsCache>>() {
        cache.lock().set_languages(&url, &languages);
    }
}
