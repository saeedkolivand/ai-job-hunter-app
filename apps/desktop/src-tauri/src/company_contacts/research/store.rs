//! `company_research`: one row per saved company holding the sanitized result
//! JSON and when it was fetched. The row follows its company (cascade), so a
//! deleted company and a factory reset take their research with them.

use std::collections::HashMap;

use rusqlite::{params, Connection, OptionalExtension};

use super::CompanyResearch;
use crate::company_contacts::ops::{company_from_row, COMPANY_COLS};
use crate::company_contacts::{Company, CompanyContactStore, SavedCompany};
use crate::db::ts_to_db;
use crate::error::{AppError, AppResult};

/// Cap on one stored result (CWE-770). `sanitized` bounds a result to about 110 kB
/// before JSON escaping, so this only ever refuses a bug.
pub(crate) const MAX_RESEARCH_BYTES: usize = 256 * 1024;

/// Sanitize and upsert `r` for `company_id`. With `only_if_newer` an existing
/// row at the same or a later `fetched_at` is kept (sync receive).
pub(crate) fn put(
    conn: &Connection,
    company_id: i64,
    r: &CompanyResearch,
    only_if_newer: bool,
) -> AppResult<()> {
    let r = r.clone().sanitized();
    let data = serde_json::to_string(&r)?;
    if data.len() > MAX_RESEARCH_BYTES {
        return Err(AppError::Validation("Research result is too large".into()));
    }
    conn.execute(
        "INSERT INTO company_research (company_id, fetched_at, data) VALUES (?1, ?2, ?3)
         ON CONFLICT (company_id) DO UPDATE SET fetched_at = excluded.fetched_at, data = excluded.data
         WHERE ?4 = 0 OR excluded.fetched_at > company_research.fetched_at",
        params![company_id, ts_to_db(r.fetched_at), data, i64::from(only_if_newer)],
    )?;
    Ok(())
}

/// A row that no longer parses is dropped (logged), never an error: the user
/// can simply run the research again.
fn parse(data: &str) -> Option<CompanyResearch> {
    serde_json::from_str(data)
        .map_err(|_| log::warn!("[company_research] skipped an unreadable stored result"))
        .ok()
}

impl CompanyContactStore {
    /// One saved company; `Validation` when it does not exist.
    pub fn company(&self, id: i64) -> AppResult<Company> {
        self.conn
            .lock()
            .query_row(
                &format!("SELECT {COMPANY_COLS} FROM companies WHERE id = ?1"),
                [id],
                company_from_row,
            )
            .optional()?
            .ok_or_else(|| AppError::Validation("Company not found".into()))
    }

    /// The cached research of a company, if it was ever run.
    pub fn research(&self, company_id: i64) -> AppResult<Option<CompanyResearch>> {
        let data: Option<String> = self
            .conn
            .lock()
            .query_row(
                "SELECT data FROM company_research WHERE company_id = ?1",
                [company_id],
                |r| r.get(0),
            )
            .optional()?;
        Ok(data.as_deref().and_then(parse))
    }

    /// Store `r` as the company's research, replacing any earlier run, in one
    /// transaction. A degraded `r` (no brief or fit) keeps the stored one (see
    /// [`CompanyResearch::keep_previous_ai`]). Returns what was stored.
    /// `Validation` when the company no longer exists.
    pub fn put_research(&self, company_id: i64, r: &CompanyResearch) -> AppResult<CompanyResearch> {
        let mut guard = self.conn.lock();
        let tx = guard.transaction()?;
        let exists = tx
            .query_row(
                "SELECT 1 FROM companies WHERE id = ?1",
                [company_id],
                |_| Ok(()),
            )
            .optional()?
            .is_some();
        if !exists {
            return Err(AppError::Validation("Company not found".into()));
        }
        let old: Option<String> = tx
            .query_row(
                "SELECT data FROM company_research WHERE company_id = ?1",
                [company_id],
                |r| r.get(0),
            )
            .optional()?;
        let merged = match old.as_deref().and_then(parse) {
            Some(old) => r.clone().keep_previous_ai(&old),
            None => r.clone(),
        };
        put(&tx, company_id, &merged, false)?;
        tx.commit()?;
        Ok(merged.sanitized())
    }

    /// [`Self::list`] with each company's research attached: the backup and
    /// sync view (the UI list stays light).
    pub(in crate::company_contacts) fn list_full(&self) -> AppResult<Vec<SavedCompany>> {
        let conn = self.conn.lock();
        let mut rows = Self::list_on(&conn)?;
        let mut stmt = conn.prepare("SELECT company_id, data FROM company_research")?;
        let mut by_company: HashMap<i64, CompanyResearch> = stmt
            .query_map([], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?)))?
            .filter_map(Result::ok)
            .filter_map(|(id, data)| Some((id, parse(&data)?)))
            .collect();
        for row in &mut rows {
            row.research = by_company.remove(&row.company.id);
        }
        Ok(rows)
    }
}
