//! Which re-surfaced jobs keep their prior note this run (#1446, slice 3).

use std::collections::{HashMap, HashSet};

use crate::autopilot::{needs_regeneration, Autopilot, BaseResumes, FoundJob};
use crate::documents::keywords::description_is_blank;
use crate::scraping::boards::common::canonical_job_key;

fn key_of(j: &FoundJob) -> String {
    canonical_job_key(&j.url, &j.title, &j.company)
}

/// Add the keys of jobs requiring a language the user does not speak (#1682): automation
/// never spends a generation on a job the user cannot take. `ai` holds the stored AI
/// answers by canonical key: they override the fresh detector result on `jobs`, both ways.
pub(crate) fn skip_language_flagged(
    keys: &mut HashSet<String>,
    jobs: &[FoundJob],
    speaks: &[String],
    ai: &crate::language_req::AiAnswers,
) {
    if speaks.is_empty() {
        return;
    }
    keys.extend(
        jobs.iter()
            .filter(|j| {
                !j.effective_languages(ai)
                    .unspoken_required(speaks)
                    .is_empty()
            })
            .map(key_of),
    );
}

/// Canonical keys the notes loop must NOT pay for: every prior job, except one whose note is
/// stamped against a résumé or description that no longer matches. The résumé compared is the base
/// résumé the merge will keep (the incoming copy's when this run scored it, else the prior row's);
/// the description is the one the merge will keep: the incoming copy's when it has real text, else
/// the prior row's. A legacy unstamped note stays settled (labelled stale on read, never
/// mass-regenerated), and a row held for identity review keeps its content, so its note cannot
/// change either.
pub(crate) fn settled_note_keys(
    autopilot: &Autopilot,
    base: &BaseResumes,
    incoming: &[FoundJob],
) -> HashSet<String> {
    let incoming_by_key: HashMap<String, &FoundJob> =
        incoming.iter().map(|j| (key_of(j), j)).collect();
    autopilot
        .found_jobs
        .iter()
        .filter_map(|prior| {
            let key = key_of(prior);
            let incoming = incoming_by_key.get(&key).copied();
            let fresh = incoming
                .and_then(|j| j.description.as_deref())
                .filter(|d| !description_is_blank(Some(d)));
            let description = fresh.or(prior.description.as_deref());
            let scored_now = incoming
                .filter(|j| j.base_resume_id.is_some())
                .unwrap_or(prior);
            let resume = base.text_for(scored_now);
            let regenerate =
                prior.identity_review.is_none() && needs_regeneration(prior, resume, description);
            (!regenerate).then_some(key)
        })
        .collect()
}

/// Give a re-surfaced job with a blank description the prior row's text — the description the
/// merge keeps — so a regenerated note is stamped against the text it will sit beside.
pub(crate) fn fill_blank_descriptions(autopilot: &Autopilot, incoming: &mut [FoundJob]) {
    let prior: HashMap<String, &str> = autopilot
        .found_jobs
        .iter()
        .filter_map(|p| Some((key_of(p), p.description.as_deref()?)))
        .filter(|(_, d)| !description_is_blank(Some(d)))
        .collect();
    for job in incoming
        .iter_mut()
        .filter(|j| description_is_blank(j.description.as_deref()))
    {
        if let Some(d) = prior.get(&key_of(job)) {
            job.description = Some((*d).to_string());
        }
    }
}

/// An UNSCORED re-surfaced job keeps its prior row's base résumé in the merge, so its note must be
/// grounded in and stamped against that résumé, not the first base one. Scored jobs keep the
/// incoming winner. Only `base_resume_id` is set: the merge adopts it only together with a score.
pub(crate) fn inherit_prior_base_resumes(autopilot: &Autopilot, incoming: &mut [FoundJob]) {
    let prior: HashMap<String, &str> = autopilot
        .found_jobs
        .iter()
        .filter_map(|p| Some((key_of(p), p.base_resume_id.as_deref()?)))
        .collect();
    for job in incoming
        .iter_mut()
        .filter(|j| j.score.is_none() && j.base_resume_id.is_none())
    {
        if let Some(id) = prior.get(&key_of(job)) {
            job.base_resume_id = Some((*id).to_string());
        }
    }
}

#[cfg(test)]
mod tests;
