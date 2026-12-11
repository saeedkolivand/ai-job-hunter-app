//! Best fit (ADR-055): score ONE job against every base résumé and pick the résumé
//! that stands for it. A thin loop over [`score_one`] — same kernel, same
//! `match_scores` cache — so a repeat is free and nothing here can drift from the
//! number the Jobs page shows.

use serde::Serialize;
use serde_json::Value;

use super::parse_resume_keywords;
use super::score::{score_one, MatchSurface, ScoreIo};
use crate::documents::{DocumentRecord, DocumentStore};
use crate::error::{AppError, AppResult};

/// One base résumé's score against the job.
#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ResumeScore {
    pub resume_id: String,
    pub resume_title: String,
    pub score: f64,
}

/// The résumé that stands for a job, plus every base résumé's score.
#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct BestFit {
    pub resume_id: String,
    pub resume_title: String,
    pub score: f64,
    /// `true` when a valid sticky pick decided it, `false` when the score did.
    pub picked: bool,
    pub per_resume: Vec<ResumeScore>,
}

/// Pick the winner: a valid `pick` wins outright; otherwise the highest score, a
/// tie going to the default résumé, then the oldest. Pure — `None` for no résumés.
pub(crate) fn choose(
    base: &[DocumentRecord],
    scores: Vec<ResumeScore>,
    pick: Option<&str>,
) -> Option<BestFit> {
    let age = |s: &ResumeScore| {
        base.iter()
            .find(|d| d.id == s.resume_id)
            .map_or((false, u64::MAX), |d| (d.is_default, d.created_at))
    };
    let winner = pick
        .and_then(|id| scores.iter().find(|s| s.resume_id == id))
        .or_else(|| {
            scores.iter().min_by(|a, b| {
                let ((a_def, a_at), (b_def, b_at)) = (age(a), age(b));
                b.score
                    .total_cmp(&a.score)
                    .then(b_def.cmp(&a_def))
                    .then(a_at.cmp(&b_at))
            })
        })?
        .clone();
    let picked = pick == Some(winner.resume_id.as_str());
    Some(BestFit {
        resume_id: winner.resume_id,
        resume_title: winner.resume_title,
        score: winner.score,
        picked,
        per_resume: scores,
    })
}

/// [`choose`] among only the scored entries that are in the `base` snapshot, so a
/// résumé unmarked while scoring (or one marked but never scored) cannot win or
/// appear. Pure.
pub(crate) fn select(
    base: &[DocumentRecord],
    scores: &[ResumeScore],
    pick: Option<&str>,
) -> Option<BestFit> {
    let kept: Vec<ResumeScore> = scores
        .iter()
        .filter(|s| base.iter().any(|d| d.id == s.resume_id))
        .cloned()
        .collect();
    choose(base, kept, pick)
}

/// Snapshots to settle before giving up: each round scores whatever the latest
/// snapshot gained, so more than a few means the library is churning under us.
const MAX_SNAPSHOTS: usize = 4;

/// Score `job_text` against every base résumé and [`choose`] among them.
///
/// The winner is chosen from ONE coherent snapshot of the base set and the sticky
/// pick ([`DocumentStore::base_snapshot`]) in which EVERY member is scored: the
/// loop scores the snapshot's unscored members and re-reads it until nothing is
/// left to score, so a résumé marked (and picked) mid-flight is never dropped.
///
/// `Err` when the job text is unavailable (`score_one`'s job-not-found message),
/// there is no résumé at all, or the base set kept changing past
/// [`MAX_SNAPSHOTS`] rounds. A résumé whose score cannot be read counts as 0,
/// never a failure of the whole call.
pub(super) async fn best_fit(
    io: &dyn ScoreIo,
    store: &DocumentStore,
    job_id: &str,
    job_text: Option<String>,
    semantic_enabled: i64,
    job_url: Option<&str>,
) -> AppResult<BestFit> {
    let url = job_url.unwrap_or("");
    let active = store.embedding_config();
    let mut scores: Vec<ResumeScore> = Vec::new();
    for _ in 0..MAX_SNAPSHOTS {
        let snapshot = store.base_snapshot(url);
        let todo: Vec<&DocumentRecord> = snapshot
            .0
            .iter()
            .filter(|r| !scores.iter().any(|s| s.resume_id == r.id))
            .collect();
        if todo.is_empty() {
            return select(&snapshot.0, &scores, snapshot.1.as_deref())
                .ok_or_else(|| AppError::Validation("no resume available".into()));
        }
        for resume in todo {
            let scored = score_one(
                io,
                store,
                resume,
                parse_resume_keywords(resume).as_deref(),
                &active,
                job_id,
                job_text.clone(),
                semantic_enabled,
                MatchSurface::JobsPage,
                None, // user-initiated: not charged against the unattended daily ceiling
            )
            .await;
            if scored.get("error").is_some() && scores.is_empty() {
                let msg = scored["error"].as_str().unwrap_or("job not found");
                return Err(AppError::Message(msg.to_string())); // identical for every résumé
            }
            scores.push(ResumeScore {
                resume_id: resume.id.clone(),
                resume_title: resume.title.clone(),
                score: scored
                    .get("combined")
                    .and_then(Value::as_f64)
                    .unwrap_or(0.0),
            });
        }
    }
    Err(AppError::Validation(
        "résumé library kept changing; try again".into(),
    ))
}
