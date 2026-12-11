//! Base résumés (ADR-055): the marked set, its single definition, rename, and the
//! sticky per-job pick.
//!
//! [`DocumentStore::base_set`] is the ONLY place that decides which résumés count
//! as base — every caller (best fit, the Jobs surfaces, autopilot) goes through it.

use rusqlite::{params, OptionalExtension};

use super::{DocumentRecord, DocumentStore};
use crate::db::{now_ms, ts_to_db};
use crate::error::{AppError, AppResult};

/// Longest accepted document title (matches the import schema's `name` cap).
pub(crate) const MAX_TITLE_CHARS: usize = 512;

impl DocumentStore {
    /// The base résumés: every marked document, oldest first; when none is
    /// marked, `[default document]` (empty only with no documents at all).
    pub fn base_set(&self) -> Vec<DocumentRecord> {
        let mut marked: Vec<DocumentRecord> =
            self.list().into_iter().filter(|d| d.is_base).collect();
        if marked.is_empty() {
            return self.default_document().into_iter().collect();
        }
        marked.sort_by_key(|d| d.created_at);
        marked
    }

    /// Mark or unmark a document as a base résumé. Unmarking drops that résumé's
    /// per-job picks (a pick must name a base résumé).
    pub fn set_base(&self, id: &str, is_base: bool) -> AppResult<()> {
        let mut conn = self.conn.lock();
        let tx = conn.transaction()?;
        let changed = tx.execute(
            "UPDATE documents SET is_base = ?2 WHERE id = ?1",
            params![id, i64::from(is_base)],
        )?;
        if changed == 0 {
            return Err(AppError::Validation(format!("document not found: {id}")));
        }
        if !is_base {
            tx.execute(
                "DELETE FROM job_resume_picks WHERE resume_id = ?1",
                params![id],
            )?;
        }
        tx.commit()?;
        Ok(())
    }

    /// Rename a document (the title names the role). Trimmed; blank or over
    /// [`MAX_TITLE_CHARS`] is refused.
    pub fn set_title(&self, id: &str, title: &str) -> AppResult<()> {
        let title = title.trim();
        if title.is_empty() || title.chars().count() > MAX_TITLE_CHARS {
            return Err(AppError::Validation(format!(
                "title must be 1-{MAX_TITLE_CHARS} characters"
            )));
        }
        let changed = self.conn.lock().execute(
            "UPDATE documents SET title = ?2 WHERE id = ?1",
            params![id, title],
        )?;
        if changed == 0 {
            return Err(AppError::Validation(format!("document not found: {id}")));
        }
        Ok(())
    }

    /// The per-job pick for `job_url`, but only while it still names a résumé in
    /// the base set — a stale pick is ignored, never an error.
    pub fn valid_pick(&self, job_url: &str) -> Option<String> {
        let key = job_key(job_url)?;
        let id: String = self
            .conn
            .lock()
            .query_row(
                "SELECT resume_id FROM job_resume_picks WHERE job_key = ?1",
                params![key],
                |r| r.get(0),
            )
            .optional()
            .ok()??;
        self.base_set().iter().any(|d| d.id == id).then_some(id)
    }

    /// Stick `resume_id` for this job. Refused unless it is in the base set.
    pub fn set_pick(&self, job_url: &str, resume_id: &str) -> AppResult<()> {
        let key = job_key(job_url)
            .ok_or_else(|| AppError::Validation("job url must not be blank".into()))?;
        if !self.base_set().iter().any(|d| d.id == resume_id) {
            return Err(AppError::Validation(
                "only a base résumé can be picked for a job".into(),
            ));
        }
        self.exec(
            "INSERT INTO job_resume_picks (job_key, resume_id, picked_at) VALUES (?1, ?2, ?3)
             ON CONFLICT(job_key) DO UPDATE SET resume_id = excluded.resume_id, picked_at = excluded.picked_at",
            params![key, resume_id, ts_to_db(now_ms())],
        )
    }

    /// Forget the pick for this job (back to best fit). A blank url is a no-op.
    pub fn clear_pick(&self, job_url: &str) -> AppResult<()> {
        match job_key(job_url) {
            Some(key) => self.exec(
                "DELETE FROM job_resume_picks WHERE job_key = ?1",
                params![key],
            ),
            None => Ok(()),
        }
    }
}

/// The canonical pick key; `None` for a blank url.
fn job_key(job_url: &str) -> Option<String> {
    let key = crate::applications::normalize_job_url(job_url);
    (!key.is_empty()).then_some(key)
}
