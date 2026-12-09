//! Required-language reads for the autopilot commands (#1682): the user's
//! spoken languages, and the derived `requires_languages` on each found job.

use tauri::{AppHandle, Manager};

use crate::autopilot::Autopilot;

/// Languages the user speaks; empty = the filter is off (also when the store is absent).
pub(crate) fn spoken_languages(app: &AppHandle) -> Vec<String> {
    app.try_state::<crate::job_preferences::JobPreferencesStore>()
        .map(|s| s.speaks_languages())
        .unwrap_or_default()
}

/// Fill each found job's `requires_languages` so the UI can fold it with its reason.
pub(crate) fn enrich_requires_languages(app: &AppHandle, list: &mut [Autopilot]) {
    let speaks = spoken_languages(app);
    if speaks.is_empty() {
        return;
    }
    for job in list.iter_mut().flat_map(|a| a.found_jobs.iter_mut()) {
        job.requires_languages = job.unspoken_required(&speaks);
    }
}
