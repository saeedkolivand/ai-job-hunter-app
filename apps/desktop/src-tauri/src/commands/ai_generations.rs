use serde_json::{json, Value};
use tauri::{AppHandle, Manager};

use crate::ai_generations::sanitize_quality_report;
use crate::ipc_contracts::ai::{AiGenerationSaveRequest, AiGenerationUpdateRequest};
use crate::observability::sanitize_reason;

#[tauri::command]
pub async fn ai_generations_list(app: AppHandle) -> Value {
    let store = app.state::<crate::ai_generations::AiGenerationStore>();
    serde_json::to_value(store.list()).unwrap_or(json!([]))
}

#[tauri::command]
pub async fn ai_generations_save(app: AppHandle, req: AiGenerationSaveRequest) -> Value {
    let store = app.state::<crate::ai_generations::AiGenerationStore>();

    let rec = crate::ai_generations::AiGenerationRecord {
        id: crate::ai_generations::make_generation_id(),
        created_at: crate::db::now_ms(),
        candidate_name: req.candidate_name,
        job_title: req.job_title,
        company_name: req.company_name,
        resume_language: req.resume_language,
        job_ad_language: req.job_ad_language,
        target_language: req.target_language,
        mismatch: req.mismatch,
        top_requirements: req.top_requirements,
        mode: req.mode,
        resume_text: req.resume_text,
        cover_letter_text: req.cover_letter_text,
        job_ad: req.job_ad,
        job_url: req.job_url,
        board: req.board,
        application_answers: req
            .application_answers
            .into_iter()
            .map(|a| crate::ai_generations::ApplicationAnswer {
                id: a.id,
                question: a.question,
                answer: a.answer,
            })
            .collect(),
        company_brief: req.company_brief,
        interview_questions: req
            .interview_questions
            .into_iter()
            .map(|q| crate::ai_generations::InterviewQuestion {
                id: q.id,
                question: q.question,
                why: q.why,
                audience: q.audience,
            })
            .collect(),
        email_subject: req.email_subject,
        email_body: req.email_body,
        application_id: None,
        // Absent = "this save carries no fresh report" — `save_application`'s
        // merge (`merge_quality_report`) keeps whatever report is already on
        // the aggregate for exactly that case. An over-cap report hits the
        // same "no report" outcome deliberately: a byte-position clamp would
        // truncate mid-JSON instead, which `merge_quality_report` would then
        // treat as unparseable and silently drop with no signal at all.
        quality_report: sanitize_quality_report(
            req.quality_report.unwrap_or_default(),
            "ai_generations_save",
        ),
        // Written only by an export (`record_export_template_by_id`), never by a content save.
        last_export_template: None,
        base_resume_id: req.base_resume_id.filter(|id| !id.trim().is_empty()),
    };

    // ADR 0001: the Application aggregate is the source of truth for status +
    // "applied". A generation is its child Document. So before persisting the
    // generation we upsert/advance the Application for this job_url (Generate
    // origin → `saved`, never `applied`), then store the generation (which still carries its
    // own job/company/board copy for backward compatibility + offline export).
    // Per-job aggregate (generation side): merge into that job's generation row so
    // résumé/cover/answers/brief from separate actions land on one document record.
    match save_linked(
        &store,
        app.try_state::<crate::applications::ApplicationStore>()
            .as_deref(),
        app.try_state::<crate::documents::DocumentStore>()
            .as_deref(),
        rec,
    ) {
        Ok(id) => json!({ "id": id, "success": true }),
        Err(e) => json!({ "error": e }),
    }
}

/// [`link_application`], then the generation save, then the résumé snapshot on the
/// Application: stamped only once the save has succeeded, so a failed save leaves
/// the Application's snapshot untouched. Pulled out of the command so it is
/// testable without an `AppHandle`.
fn save_linked(
    store: &crate::ai_generations::AiGenerationStore,
    apps: Option<&crate::applications::ApplicationStore>,
    docs: Option<&crate::documents::DocumentStore>,
    mut rec: crate::ai_generations::AiGenerationRecord,
) -> crate::error::AppResult<String> {
    let pending = link_application(apps, docs, &mut rec);
    let id = store.save_application(rec)?;
    if let (Some(apps), Some((app_id, base))) = (apps, pending) {
        stamp_base_resume(apps, &app_id, Some(&base));
    }
    Ok(id)
}

/// Upsert/advance the Application a generation belongs to and link `rec` to it by FK.
/// A job-less generation (blank `job_url`, e.g. Résumé Builder / AI Generate with no
/// posting) is a Documents entry only: an empty url never merges, so upserting would
/// mint a fresh company-less row on every save (#1358). Pulled out of the
/// command so the gate is unit-testable without an `AppHandle`. Returns the
/// `(application id, résumé snapshot)` still to stamp once the save succeeds.
fn link_application(
    apps: Option<&crate::applications::ApplicationStore>,
    docs: Option<&crate::documents::DocumentStore>,
    rec: &mut crate::ai_generations::AiGenerationRecord,
) -> Option<(String, (String, String))> {
    // Verified first, so an unknown id never lands on the generation even when
    // the save is job-less and links no Application.
    let base = verified_base_resume(docs, rec);
    let apps = apps.filter(|_| !rec.job_url.trim().is_empty())?;
    let meta = crate::applications::ApplicationMeta {
        company: rec.company_name.clone(),
        title: rec.job_title.clone(),
        candidate: rec.candidate_name.clone(),
        brief: rec.company_brief.clone(),
        job_description: String::new(), // ponytail: JD persistence is scoped to import + the update IPC
        answers: rec.application_answers.clone(),
        job_summary: String::new(),
        salary_min: None,
        salary_max: None,
        salary_currency: None,
    };
    match apps.upsert_for_origin(
        &rec.job_url,
        &rec.board,
        &meta,
        crate::applications::ApplicationOrigin::Generate,
        None,
    ) {
        // Link the generation to its parent Application via the FK so the detail
        // page can join docs by `application_id` instead of a raw-vs-normalized
        // url string compare (which never matches for query-id boards like Indeed:
        // the Application stores the normalized url, the generation the raw one).
        Ok(app_id) => {
            rec.application_id = Some(app_id.clone());
            base.map(|b| (app_id, b))
        }
        // Non-fatal: a failed Application upsert must not lose the generation the
        // user just produced. The generation save is the user-visible action; the
        // aggregate (and the FK, via boot-time backfill) can be re-derived.
        Err(e) => {
            log::warn!(
                "[ai_generations] application upsert failed (non-fatal): {}",
                sanitize_reason(&e.to_string())
            );
            None
        }
    }
}

/// Check the base résumé a run claims against the library: keep `rec.base_resume_id`
/// only when it names a stored document (a pasted-text run, an unknown or deleted
/// id → `None`) and return `(id, title snapshot)` for the Application. `pub(crate)`:
/// the staged pipeline's save reuses it.
pub(crate) fn verified_base_resume(
    docs: Option<&crate::documents::DocumentStore>,
    rec: &mut crate::ai_generations::AiGenerationRecord,
) -> Option<(String, String)> {
    let doc = rec.base_resume_id.take().and_then(|id| docs?.get(&id))?;
    let title = if doc.title.trim().is_empty() {
        doc.name.clone()
    } else {
        doc.title.clone()
    };
    rec.base_resume_id = Some(doc.id.clone());
    Some((doc.id, title))
}

/// Stamp the résumé on the Application, non-fatally: the generation the user just
/// produced matters more than this bookkeeping. Never overwrites with nothing
/// (`set_base_resume` ignores a blank id).
pub(crate) fn stamp_base_resume(
    apps: &crate::applications::ApplicationStore,
    app_id: &str,
    base: Option<&(String, String)>,
) {
    let Some((resume_id, title)) = base else {
        return;
    };
    if let Err(e) = apps.set_base_resume(app_id, resume_id, title) {
        log::warn!(
            "[ai_generations] could not record the base résumé (non-fatal): {}",
            sanitize_reason(&e.to_string())
        );
    }
}

#[tauri::command]
pub async fn ai_generations_update(app: AppHandle, req: AiGenerationUpdateRequest) -> Value {
    let store = app.state::<crate::ai_generations::AiGenerationStore>();
    // Direct overwrite of exactly the provided text fields, selected by id —
    // distinct from the save merge-upsert, so a user edit can replace text the
    // merge would have kept.
    match store.update_texts(&req.id, req.resume_text, req.cover_letter_text) {
        Ok(()) => json!({ "success": true }),
        Err(e) => json!({ "error": e }),
    }
}

/// Delete the PIPELINE RUN TRAIL of every posting these generations belonged
/// to — the cascade a generation delete owes.
///
/// **This is the PRIMARY delete.** `applications_delete` cascades already, but
/// the Documents page's "delete this generated résumé" is the button a user
/// actually reaches for, and it removed the `ai_generations` row while leaving
/// the run trail behind: a max-depth run persists its full re-seeded strategy
/// (the whole employment history) and its full evidence map (verbatim résumé
/// quotes) in `pipeline_run_events.artifact_json`. With the aggregate gone
/// those rows have no owner, no UI, and no eviction — retention partitions on
/// `(job_url, kind)` and only ever evicts the FOURTH run of a posting that is
/// still being run, which a deleted one never is — and `DataStore::export`
/// ships every one of them into the user's backups.
///
/// Called with the urls read BEFORE the delete (the row is what answers the
/// question) and only AFTER it succeeded (a failed delete must not take the
/// trail with it). Best-effort and non-fatal, like every other cascade here:
/// the store logs its own failures, and the user's delete already happened.
///
/// **The crash window between the two is accepted.** A process death after the
/// `ai_generations` row is gone and before this runs leaves an orphaned trail —
/// the same shape as every other non-fatal cascade in this file and in
/// `applications_delete`, and the same order they all use (the parent delete is
/// the thing the user asked for and must not be held hostage to a child).
/// A boot-time orphan sweep was considered and rejected: it is real machinery
/// (a second definition of "orphaned", a scan on every start) for a window
/// measured in microseconds, and the driver that actually produced orphans at
/// scale — a restore binding raw job urls, which made EVERY cascade a silent
/// no-op — is fixed at its own write site in `PipelineRunStore::import`.
fn purge_run_trails(app: &AppHandle, job_urls: &[String]) {
    if job_urls.is_empty() {
        return;
    }
    if let Some(runs) = app.try_state::<crate::pipeline::runs::PipelineRunStore>() {
        runs.delete_for_jobs(job_urls);
    }
}

#[tauri::command]
pub async fn ai_generations_remove(app: AppHandle, id: String) -> Value {
    let store = app.state::<crate::ai_generations::AiGenerationStore>();
    let job_urls = store.job_urls_for(std::slice::from_ref(&id));
    match store.remove(&id) {
        Ok(()) => {
            purge_run_trails(&app, &job_urls);
            json!({ "success": true })
        }
        Err(e) => json!({ "error": e }),
    }
}

#[tauri::command]
pub async fn ai_generations_remove_bulk(app: AppHandle, ids: Vec<String>) -> Value {
    let store = app.state::<crate::ai_generations::AiGenerationStore>();
    let job_urls = store.job_urls_for(&ids);
    match store.remove_many(&ids) {
        Ok(count) => {
            purge_run_trails(&app, &job_urls);
            json!({ "success": true, "count": count })
        }
        Err(e) => json!({ "error": e }),
    }
}

#[cfg(test)]
mod tests;
