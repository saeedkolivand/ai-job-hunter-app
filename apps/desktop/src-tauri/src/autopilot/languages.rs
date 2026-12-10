//! Required-language reads of a [`FoundJob`] (#1682).

use super::FoundJob;
use crate::language_req::{note_ai, AiAnswers, JobLanguages, LanguageSource};

impl FoundJob {
    /// Stored languages, else a detector pass over the stored text (records
    /// written before the field existed are read lazily, never rewritten).
    pub fn languages_or_detect(&self) -> JobLanguages {
        self.languages
            .clone()
            .unwrap_or_else(|| self.detect_languages())
    }

    /// Key for [`crate::language_req::AiAnswers`].
    pub(crate) fn language_key(&self) -> String {
        crate::scraping::boards::common::canonical_job_key(&self.url, &self.title, &self.company)
    }

    /// The languages that decide for this job: an AI answer from any copy of it
    /// (`ai`), else its own stored result, else a detector pass.
    pub(crate) fn effective_languages(&self, ai: &AiAnswers) -> JobLanguages {
        ai.get(&self.language_key())
            .cloned()
            .unwrap_or_else(|| self.languages_or_detect())
    }

    /// Codes of the required languages the user does not speak.
    pub fn unspoken_required(&self, speaks: &[String]) -> Vec<String> {
        if speaks.is_empty() {
            return Vec::new();
        }
        self.languages_or_detect().unspoken_required(speaks)
    }

    /// A detector pass over this row's own title and description.
    pub(crate) fn detect_languages(&self) -> JobLanguages {
        JobLanguages::detected(&self.title, self.description.as_deref().unwrap_or(""))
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

/// Every AI answer held by `jobs`, by canonical job key.
pub(crate) fn ai_answers<'a>(jobs: impl IntoIterator<Item = &'a FoundJob>) -> AiAnswers {
    let mut out = AiAnswers::new();
    for j in jobs {
        note_ai(&mut out, j.language_key(), j.languages.as_ref());
    }
    out
}

impl super::AutopilotStore {
    /// Store the job analysis' language answer (it replaces the detector's) on the
    /// rows of the posting at `url`: rows with exactly that url, else the one
    /// distinct stored url sharing its normalized key ([`crate::language_req::target_url`]).
    /// Returns how many rows changed.
    pub fn set_job_languages(&self, url: &str, languages: &JobLanguages) -> usize {
        let mut map = self.load();
        let Some(target) = crate::language_req::target_url(
            map.values()
                .flat_map(|a| a.found_jobs.iter().map(|j| j.url.as_str())),
            url,
        ) else {
            return 0;
        };
        let mut changed = 0;
        for ap in map.values_mut() {
            for job in ap
                .found_jobs
                .iter_mut()
                .filter(|j| j.url == target)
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
