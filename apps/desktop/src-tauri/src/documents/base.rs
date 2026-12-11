//! Base résumés (ADR-055): the marked set, its single definition, rename, and the
//! sticky per-job pick.
//!
//! [`DocumentStore::base_set`] is the ONLY place that decides which résumés count
//! as base — every caller (best fit, the Jobs surfaces, autopilot) goes through it.

use rusqlite::{params, OptionalExtension};

use super::{record_from_row, DocumentRecord, DocumentStore};
use crate::db::{now_ms, ts_to_db};
use crate::error::{AppError, AppResult};

impl DocumentRecord {
    /// A fresh, unmarked library record for already-extracted résumé text: the one
    /// construction every import path shares (a file upload, an autopilot's pasted
    /// text), with the normalized keyword set cached so the match path skips
    /// re-tokenizing. Sorted for deterministic JSON; stemming happens at match time.
    pub fn from_import(name: String, locale: Option<String>, text: String) -> Self {
        let mut keywords: Vec<String> = crate::documents::keywords::keywords_normalized(&text)
            .into_iter()
            .collect();
        keywords.sort();
        Self {
            id: super::make_doc_id(),
            title: name.clone(),
            name,
            locale,
            text,
            pages: None,
            created_at: now_ms(),
            indexed: false,
            is_default: false,
            is_base: false,
            keywords_json: serde_json::to_string(&keywords).ok(),
        }
    }
}

/// Longest accepted document title (matches the import schema's `name` cap).
pub(crate) const MAX_TITLE_CHARS: usize = 512;

impl DocumentStore {
    /// The base résumés: every marked document, oldest first; when none is
    /// marked, `[default document]` (empty only with no documents at all).
    pub fn base_set(&self) -> Vec<DocumentRecord> {
        base_in(&self.conn.lock())
    }

    /// The base set and the sticky pick for `job_url` read under ONE lock, so a
    /// concurrent mark/unmark/pick change cannot leave them describing different
    /// moments. The pick is `Some` only while it names a résumé in that set.
    pub fn base_snapshot(&self, job_url: &str) -> (Vec<DocumentRecord>, Option<String>) {
        let conn = self.conn.lock();
        let base = base_in(&conn);
        let pick = pick_in(&conn, job_url).filter(|id| base.iter().any(|d| &d.id == id));
        (base, pick)
    }

    /// Mark or unmark a document as a base résumé. Unmarking keeps its per-job picks:
    /// they go dormant ([`Self::valid_pick`] ignores a pick outside the base set) and
    /// re-marking restores them. Only removing the document deletes them.
    pub fn set_base(&self, id: &str, is_base: bool) -> AppResult<()> {
        let changed = self.conn.lock().execute(
            "UPDATE documents SET is_base = ?2 WHERE id = ?1",
            params![id, i64::from(is_base)],
        )?;
        if changed == 0 {
            return Err(AppError::Validation(format!("document not found: {id}")));
        }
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
        self.base_snapshot(job_url).1
    }

    /// Stick `resume_id` for this job. Refused unless it is in the base set.
    pub fn set_pick(&self, job_url: &str, resume_id: &str) -> AppResult<()> {
        let key = job_key(job_url)
            .ok_or_else(|| AppError::Validation("job url must not be blank".into()))?;
        // One transaction on the held connection: the membership check and the
        // insert cannot straddle a concurrent `set_base`.
        let mut conn = self.conn.lock();
        let tx = conn.transaction()?;
        let in_base = base_in(&tx).iter().any(|d| d.id == resume_id);
        if !in_base {
            return Err(AppError::Validation(
                "only a base résumé can be picked for a job".into(),
            ));
        }
        tx.execute(
            "INSERT INTO job_resume_picks (job_key, resume_id, picked_at) VALUES (?1, ?2, ?3)
             ON CONFLICT(job_key) DO UPDATE SET resume_id = excluded.resume_id, picked_at = excluded.picked_at",
            params![key, resume_id, ts_to_db(now_ms())],
        )?;
        tx.commit()?;
        Ok(())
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

const DOC_COLS: &str =
    "id, title, name, locale, text, pages, created_at, indexed, is_default, keywords_json, is_base";

/// [`DocumentStore::base_set`] on a held connection: the marked documents, oldest
/// first; else the default document.
fn base_in(conn: &rusqlite::Connection) -> Vec<DocumentRecord> {
    let query = |sql: String| -> Vec<DocumentRecord> {
        conn.prepare(&sql)
            .and_then(|mut stmt| stmt.query_map([], record_from_row)?.collect())
            .unwrap_or_default()
    };
    let marked = query(format!(
        "SELECT {DOC_COLS} FROM documents WHERE is_base = 1 ORDER BY created_at ASC"
    ));
    if !marked.is_empty() {
        return marked;
    }
    query(format!(
        "SELECT {DOC_COLS} FROM documents ORDER BY is_default DESC, created_at DESC LIMIT 1"
    ))
}

/// The raw stored pick for a job (validity is the caller's concern).
fn pick_in(conn: &rusqlite::Connection, job_url: &str) -> Option<String> {
    conn.query_row(
        "SELECT resume_id FROM job_resume_picks WHERE job_key = ?1",
        params![job_key(job_url)?],
        |r| r.get(0),
    )
    .optional()
    .ok()?
}

/// The canonical pick key; `None` for a blank url.
fn job_key(job_url: &str) -> Option<String> {
    let key = crate::applications::normalize_job_url(job_url);
    (!key.is_empty()).then_some(key)
}
