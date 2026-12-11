//! Read-time derivation of `FoundJob::notes_stale` (#1446): a note is stale when the base résumé its
//! job is scored against NOW, or the job's description, no longer matches the stamp stored with the note.

use tauri::AppHandle;

use super::guards::base_resumes;
use crate::autopilot::{notes_stale, Autopilot, BaseResumes};

/// Mark every found job's `notes_stale` against its own base résumé in `base`.
pub(super) fn mark_notes_stale(ap: &mut Autopilot, base: &BaseResumes) {
    for job in ap.found_jobs.iter_mut() {
        job.notes_stale = notes_stale(job, base.text_for(job));
    }
}

/// [`mark_notes_stale`] over a list. Skips autopilots with no notes, and reads the base résumés at
/// most once, so most calls never touch the document store.
pub(crate) fn enrich_notes_stale(app: &AppHandle, list: &mut [Autopilot]) {
    let mut noted = list
        .iter_mut()
        .filter(|a| a.found_jobs.iter().any(|j| j.assistant_notes.is_some()))
        .peekable();
    if noted.peek().is_none() {
        return;
    }
    let base = base_resumes(app);
    for ap in noted {
        mark_notes_stale(ap, &base);
    }
}

#[cfg(test)]
mod tests;
