//! Required-language reads of a [`FoundJob`] (#1682).

use super::FoundJob;
use crate::language_req::{JobLanguages, LanguageSource};

impl FoundJob {
    /// Stored languages, else a detector pass over the stored text (records
    /// written before the field existed are read lazily, never rewritten).
    pub fn languages_or_detect(&self) -> JobLanguages {
        self.languages.clone().unwrap_or_else(|| {
            JobLanguages::detected(&self.title, self.description.as_deref().unwrap_or(""))
        })
    }

    /// Codes of the required languages the user does not speak.
    pub fn unspoken_required(&self, speaks: &[String]) -> Vec<String> {
        if speaks.is_empty() {
            return Vec::new();
        }
        self.languages_or_detect().unspoken_required(speaks)
    }

    /// Adopt a freshly detected result unless the AI already answered for this job.
    pub(crate) fn refresh_detected_languages(&mut self, detected: Option<&JobLanguages>) {
        if self
            .languages
            .as_ref()
            .is_some_and(|l| l.source == LanguageSource::Ai)
        {
            return;
        }
        if let Some(d) = detected {
            self.languages = Some(d.clone());
        }
    }
}

impl super::AutopilotStore {
    /// Store the job analysis' language answer on every row at `normalized_url`
    /// (it replaces the detector's). Returns how many rows changed.
    pub fn set_job_languages(&self, normalized_url: &str, languages: &JobLanguages) -> usize {
        if normalized_url.is_empty() {
            return 0; // a non-http url normalises to "" and would match every blank-url row
        }
        let mut map = self.load();
        let mut changed = 0;
        for ap in map.values_mut() {
            for job in ap
                .found_jobs
                .iter_mut()
                .filter(|j| crate::applications::normalize_job_url(&j.url) == normalized_url)
                .filter(|j| j.languages.as_ref() != Some(languages))
            {
                job.languages = Some(languages.clone());
                changed += 1;
            }
        }
        if changed > 0 {
            self.save(map);
        }
        changed
    }
}

/// Give every found job that predates the field its detector result, once. Returns
/// whether anything changed (the caller persists). Idempotent by construction: a
/// filled row is never visited again, so this cannot rerun on every boot.
pub(super) fn backfill_languages(
    map: &mut std::collections::HashMap<String, super::Autopilot>,
) -> bool {
    let mut changed = false;
    for job in map
        .values_mut()
        .flat_map(|a| a.found_jobs.iter_mut())
        .filter(|j| j.languages.is_none())
    {
        job.languages = Some(JobLanguages::detected(
            &job.title,
            job.description.as_deref().unwrap_or(""),
        ));
        changed = true;
    }
    changed
}
