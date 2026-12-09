//! Hand the job analysis' language answer to the job it was read from (#1682).

use parking_lot::Mutex;
use tauri::{AppHandle, Manager};

use crate::language_req::JobLanguages;
use crate::pipeline::resume::types::JobAnalysis;
use crate::pipeline::resume::{QualityCtx, RunLedger};
use crate::postings::PostingsCache;
use crate::prompt_fence::JOB_CAP;

/// The answer worth storing, if any. Not stored when there is no url (a pasted
/// posting), the model did not answer, the analysis was degraded (below the quality
/// floor), or the posting was cut at [`JOB_CAP`]: the model then never saw all of it,
/// so "none required" would be a guess that overrides a detector that did.
pub(super) fn answer(
    analysis: &JobAnalysis,
    job_url: &str,
    ad_chars: usize,
    degraded: bool,
) -> Option<JobLanguages> {
    let items = analysis.languages.as_ref()?;
    (!degraded && ad_chars <= JOB_CAP && !job_url.trim().is_empty())
        .then(|| JobLanguages::from_ai(items.clone()))
}

/// The AI answer replaces the ingest-time detector for the job at `job_url`,
/// in the found-jobs store and the live postings cache.
pub(super) fn persist(app: &AppHandle, job_url: &str, ctx: &QualityCtx<'_>, ledger: &RunLedger) {
    let degraded = ledger
        .artifact("analyze_job")
        .is_some_and(|a| a["belowFloor"].as_bool().unwrap_or(false));
    let ad_chars = ctx.input.job_ad.chars().count();
    let Some(languages) = answer(&ctx.analysis, job_url, ad_chars, degraded) else {
        return;
    };
    let url = crate::applications::normalize_job_url(job_url);
    crate::commands::autopilot::store(app)
        .lock()
        .set_job_languages(&url, &languages);
    if let Some(cache) = app.try_state::<Mutex<PostingsCache>>() {
        cache.lock().set_languages(&url, &languages);
    }
}

#[cfg(test)]
mod tests;
