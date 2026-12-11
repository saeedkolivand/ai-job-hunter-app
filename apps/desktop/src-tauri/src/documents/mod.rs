//! Native document store (SQLite-backed). Holds metadata + embedding vectors.
//!
//! Metadata is persisted in SQLite (rusqlite, bundled). Embedding vectors are
//! stored as JSON arrays in the same database — adequate for the small local
//! datasets (≤ hundreds of documents) this app handles.
//!
//! Ollama is called for embeddings via reqwest; gracefully degrades when
//! Ollama is not running.
//!
//! This file holds the store handle and the document CRUD; every other slice of
//! the same store lives in a sibling module, split by responsibility (R8):
//! `migrations` (schema), `vectors` (embedding vectors + active config),
//! `caches` (posting-vector + match-score caches), `async_ops` (the
//! `spawn_blocking` variants), `backup` (export / import), `sql` (shared
//! connection-bound queries).

use parking_lot::Mutex;
use std::path::PathBuf;
use std::sync::Arc;

use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};

use crate::db::{now_ms, run_migrations, ts_from_db, ts_to_db};
use crate::error::{AppError, AppResult};

mod async_ops;
mod backup;
mod base;
pub(crate) use base::MAX_TITLE_CHARS;
mod caches;
mod embedding;
pub mod evidence;
// Inherent `impl DocumentStore` only (the `help_vectors` cache), so there is
// nothing to re-export — see help_vectors.rs's own doc for why it is a
// separate file rather than more of mod.rs.
mod help_vectors;
pub mod keywords;
mod migrations;
mod mojibake_repair;
mod sql;
mod sync_section;
mod vectors;

pub use caches::{MatchScoreKey, OwnedMatchScoreKey};
// Re-exported flat at `documents::` so this split is invisible to every
// existing `crate::documents::X` call site (`embed` alone has ~5 external
// callers, `sha256_hex`/`EmbedBudget` several more) — see embedding.rs's doc.
pub use embedding::embed;
pub(crate) use embedding::{
    embed_charged, embed_with_config, is_synthetic_scoring_id, posting_vector_or_embed, sha256_hex,
    AppEmbedder, EmbedBudget, Embedder,
};
// `posting_vector_is_fresh` has no caller outside `embedding.rs` itself in a
// non-test build — only the `documents::tests` unit tests reach it through
// this re-export, so it is unused (and clippy `-D warnings` fails on it)
// outside `#[cfg(test)]`.
#[cfg(test)]
pub(crate) use embedding::posting_vector_is_fresh;
pub(crate) use vectors::embedding_space_changed;
pub use vectors::EmbeddingConfig;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DocumentRecord {
    #[serde(rename = "_id")]
    pub id: String,
    pub title: String,
    pub name: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub locale: Option<String>,
    pub text: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub pages: Option<u32>,
    #[serde(rename = "createdAt")]
    pub created_at: u64,
    pub indexed: bool,
    #[serde(rename = "isDefault")]
    pub is_default: bool,
    /// User-marked base résumé (one per role). Absent in pre-feature backups → `false`.
    #[serde(rename = "isBase", default)]
    pub is_base: bool,
    /// Cached normalized (un-stemmed) résumé keywords as a sorted JSON array.
    /// Populated at import; the match path stems these at query time.
    #[serde(rename = "keywordsJson", skip_serializing_if = "Option::is_none")]
    pub keywords_json: Option<String>,
}

// ── DocumentStore ─────────────────────────────────────────────────────────────

pub struct DocumentStore {
    /// Shared so a clone can move into a `spawn_blocking` closure on the hot
    /// match path (the closure must be `Send + 'static`). `parking_lot::Mutex`
    /// is not reentrant — never re-lock while a guard is held, and never hold a
    /// guard across an `.await`.
    conn: Arc<Mutex<Connection>>,
    /// Monotonic count of `upsert_posting_vector` writes, used to amortize that
    /// cache's prune onto a cheap cadence — see [`sql::prune_due`], which owns
    /// the rationale and the cadence both counters share.
    posting_writes: std::sync::atomic::AtomicU64,
    /// The same, for `match_scores`. Its own counter, not a shared one: the two
    /// tables are written by different paths at wildly different rates (a
    /// re-embed batch touches only postings; a scoring run writes both), and one
    /// counter would let the busy path drag its quiet sibling's prune along.
    match_score_writes: std::sync::atomic::AtomicU64,
}

/// Map one `documents` row, in the column order of the `SELECT`s in
/// [`DocumentStore::list`] and [`DocumentStore::get`].
fn record_from_row(row: &rusqlite::Row) -> rusqlite::Result<DocumentRecord> {
    Ok(DocumentRecord {
        id: row.get(0)?,
        title: row.get(1)?,
        name: row.get(2)?,
        locale: row.get(3)?,
        text: row.get(4)?,
        pages: row.get(5)?,
        created_at: ts_from_db(row.get::<_, i64>(6)?),
        indexed: row.get::<_, i64>(7)? != 0,
        is_default: row.get::<_, i64>(8).unwrap_or(0) != 0,
        keywords_json: row.get::<_, Option<String>>(9).unwrap_or(None),
        is_base: row.get::<_, i64>(10).unwrap_or(0) != 0,
    })
}

impl DocumentStore {
    pub fn open(data_dir: &PathBuf) -> AppResult<Self> {
        std::fs::create_dir_all(data_dir)?;
        let path = data_dir.join("documents.db");
        let mut conn = crate::db::open(&path)?;
        // The legacy `dim` backfill now runs as a one-time, `user_version`-gated
        // migration (see `backfill_vector_dims` in `migrations.rs`) instead of on
        // every `open()`.
        run_migrations(&mut conn, Self::MIGRATIONS)?;
        Ok(Self {
            conn: Arc::new(Mutex::new(conn)),
            posting_writes: std::sync::atomic::AtomicU64::new(0),
            match_score_writes: std::sync::atomic::AtomicU64::new(0),
        })
    }

    pub fn clear_all(&self) -> AppResult<()> {
        let conn = self.conn.lock();
        // The `repair_pre_pdf_text_string_mojibake` migration (see
        // `mojibake_repair::up`) snapshots every affected row's pre-repair,
        // still-corrupt text into `documents_pre_mojibake_repair` as a
        // safety net for its in-place rewrite. That snapshot holds the
        // user's ORIGINAL document text, so a full "erase my data" reset
        // must drop it too, not just the live tables — a one-shot migration
        // artifact, not a table the app writes going forward, so `DROP`
        // (not `DELETE`) is correct: `user_version` is already past this
        // migration, so it will not be recreated.
        // Every statement is attempted; the first failure is returned.
        crate::db::first_error(
            [
                "DELETE FROM vectors",
                "DELETE FROM documents",
                "DELETE FROM posting_vectors",
                "DELETE FROM match_scores",
                "DELETE FROM help_vectors",
                "DELETE FROM job_resume_picks",
                "DROP TABLE IF EXISTS documents_pre_mojibake_repair",
            ]
            .map(|sql| conn.execute(sql, [])),
        )
    }

    pub fn list(&self) -> Vec<DocumentRecord> {
        let conn = self.conn.lock();
        conn.prepare(
            "SELECT id, title, name, locale, text, pages, created_at, indexed, is_default, keywords_json, is_base
             FROM documents ORDER BY created_at DESC",
        )
        .ok()
        .and_then(|mut stmt| {
            stmt.query_map([], record_from_row)
                .ok()
                .map(|rows| rows.filter_map(|r| r.ok()).collect())
        })
        .unwrap_or_default()
    }

    /// Fetch a single document by id.
    pub fn get(&self, id: &str) -> Option<DocumentRecord> {
        let conn = self.conn.lock();
        conn.query_row(
            "SELECT id, title, name, locale, text, pages, created_at, indexed, is_default, keywords_json, is_base
             FROM documents WHERE id = ?1",
            params![id],
            record_from_row,
        )
        .ok()
    }

    /// The default document: the `is_default` row, else the most recently created one (the same
    /// fallback as `resolve_resume` and the renderer's `useDefaultResume`); `None` with no documents.
    pub fn default_document(&self) -> Option<DocumentRecord> {
        let conn = self.conn.lock();
        conn.query_row(
            "SELECT id, title, name, locale, text, pages, created_at, indexed, is_default, keywords_json, is_base
             FROM documents ORDER BY is_default DESC, created_at DESC LIMIT 1",
            [],
            record_from_row,
        )
        .ok()
    }

    pub fn insert(&self, rec: &DocumentRecord) -> AppResult<()> {
        let conn = self.conn.lock();
        // If this is the first document, automatically set it as default
        let count: i64 = conn
            .query_row("SELECT COUNT(*) FROM documents", [], |row| row.get(0))
            .unwrap_or(0);
        let is_default = if count == 0 { true } else { rec.is_default };

        // Defensive, not just the migration: a restored backup exported
        // before `repair_pre_pdf_text_string_mojibake` would otherwise
        // re-inject the mojibake via `import` -> `insert` (`serde_json`
        // round-trips an embedded NUL intact). No-op scan on clean input.
        let text = crate::extraction::pdf::repair_utf16_mojibake(&rec.text);
        let text_was_repaired = matches!(text, std::borrow::Cow::Owned(_));

        conn.execute(
            "INSERT INTO documents (id, title, name, locale, text, pages, created_at, indexed, is_default, keywords_json, is_base)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)",
            params![
                rec.id,
                rec.title,
                rec.name,
                rec.locale,
                text.as_ref(),
                rec.pages,
                ts_to_db(rec.created_at),
                rec.indexed as i64,
                is_default as i64,
                rec.keywords_json,
                rec.is_base as i64,
            ],
        )
        .map_err(|e| e.to_string())?;

        if text_was_repaired {
            // The text just changed under this id — any `vectors` row for
            // it (a stale leftover, or one `import` below is about to
            // restore) is now derived from the WRONG text. `stale_documents`
            // (`commands/ai/embeddings.rs`) decides what to re-embed purely from
            // `get_vector` presence in the active space, never `indexed`.
            conn.execute("DELETE FROM vectors WHERE doc_id = ?1", params![rec.id])
                .map_err(|e| e.to_string())?;
        }
        Ok(())
    }

    /// Run ONE statement under the connection lock, mapping the SQLite error to the
    /// store's string error — the shape every single-statement write shares (also
    /// used by the sibling modules' cache deletes).
    fn exec(&self, sql: &str, params: impl rusqlite::Params) -> AppResult<()> {
        self.conn
            .lock()
            .execute(sql, params)
            .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn set_indexed(&self, id: &str) -> AppResult<()> {
        self.exec(
            "UPDATE documents SET indexed = 1 WHERE id = ?1",
            params![id],
        )
    }

    /// Delete a document. When it was the flagged default, the newest remaining document is
    /// flagged in the same transaction, so the store agrees with the UI's "first saved" fallback
    /// instead of leaving no default (which would make run-time fallbacks pick one silently).
    pub fn remove(&self, id: &str) -> AppResult<()> {
        let mut conn = self.conn.lock();
        let tx = conn.transaction().map_err(|e| e.to_string())?;
        let was_default: bool = tx
            .query_row(
                "SELECT is_default FROM documents WHERE id = ?1",
                params![id],
                |r| r.get::<_, i64>(0),
            )
            .map(|v| v != 0)
            .unwrap_or(false);
        tx.execute("DELETE FROM documents WHERE id = ?1", params![id])
            .map_err(|e| e.to_string())?;
        tx.execute("DELETE FROM vectors WHERE doc_id = ?1", params![id])
            .map_err(|e| e.to_string())?;
        tx.execute(
            "DELETE FROM job_resume_picks WHERE resume_id = ?1",
            params![id],
        )
        .map_err(|e| e.to_string())?;
        if was_default {
            tx.execute(
                "UPDATE documents SET is_default = 1 WHERE id =
                 (SELECT id FROM documents ORDER BY created_at DESC LIMIT 1)",
                [],
            )
            .map_err(|e| e.to_string())?;
        }
        tx.commit().map_err(|e| e.to_string())?;
        Ok(())
    }

    /// Make `id` the only default. An unknown id is an error and leaves every flag
    /// untouched (the clear and the set run in one transaction).
    pub fn set_default(&self, id: &str) -> AppResult<()> {
        let mut conn = self.conn.lock();
        let tx = conn.transaction().map_err(|e| e.to_string())?;
        let exists: bool = tx
            .query_row("SELECT 1 FROM documents WHERE id = ?1", params![id], |_| {
                Ok(true)
            })
            .optional()
            .map_err(|e| e.to_string())?
            .unwrap_or(false);
        if !exists {
            return Err(AppError::Validation(format!("document not found: {id}")));
        }
        tx.execute("UPDATE documents SET is_default = 0", [])
            .map_err(|e| e.to_string())?;
        tx.execute(
            "UPDATE documents SET is_default = 1 WHERE id = ?1",
            params![id],
        )
        .map_err(|e| e.to_string())?;
        tx.commit().map_err(|e| e.to_string())?;
        Ok(())
    }
}

// ── Helpers ───────────────────────────────────────────────────────────────────

/// Millisecond cutoff for a read-side TTL miss from the live performance config.
/// `None` TTL → `i64::MIN` (no row is ever excluded). created_at is epoch-MILLIS.
fn ttl_cutoff_ms() -> i64 {
    match crate::performance::current().cache_ttl_secs {
        Some(ttl) => ts_to_db(now_ms()).saturating_sub(ttl.saturating_mul(1000)),
        None => i64::MIN,
    }
}

pub fn make_doc_id() -> String {
    use uuid::Uuid;
    format!("doc-{}-{}", now_ms(), &Uuid::new_v4().to_string()[..8])
}

#[cfg(test)]
mod tests;
