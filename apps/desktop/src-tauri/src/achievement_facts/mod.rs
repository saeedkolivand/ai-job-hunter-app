//! Achievement facts: a result the user supplied for one role (company + job
//! title), usually a metric. Kept in their own store, never written into a
//! résumé; generation treats them as source truth for any résumé that holds the
//! role. Persistence mirrors [`crate::referrals`]: its own SQLite file opened
//! with the shared migration runner. This store is the only enforcer of the
//! field caps (the Zod schema in `@ajh/shared` mirrors them).

use std::path::Path;

use parking_lot::Mutex;
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::data_store::DataStore;
use crate::db::{now_ms, run_migrations, ts_from_db, ts_to_db, Migration};
use crate::error::{AppError, AppResult};

pub const MAX_COMPANY_CHARS: usize = 120;
pub const MAX_TITLE_CHARS: usize = 120;
pub const MAX_TEXT_CHARS: usize = 300;
/// Most facts the store holds; saving a new one past this is a validation error.
pub const MAX_FACTS: usize = 200;
/// Most facts [`AchievementFactStore::facts_for_resume`] returns.
pub const MAX_FACTS_PER_RESUME: usize = 40;

/// One stored fact, keyed by role (company + title), not by document.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AchievementFact {
    pub id: String,
    pub company: String,
    pub title: String,
    pub text: String,
    pub created_at: u64,
    pub updated_at: u64,
}

/// Control whitespace becomes a space, other control chars are dropped, then trim.
fn clean(raw: &str) -> String {
    raw.chars()
        .filter_map(|c| match c {
            '\n' | '\r' | '\t' => Some(' '),
            c if c.is_control() => None,
            c => Some(c),
        })
        .collect::<String>()
        .trim()
        .to_string()
}

fn checked(label: &str, raw: &str, max: usize, required: bool) -> AppResult<String> {
    let value = clean(raw);
    if required && value.is_empty() {
        return Err(AppError::Validation(format!("{label} is required")));
    }
    if value.chars().count() > max {
        return Err(AppError::Validation(format!(
            "{label} must be at most {max} characters"
        )));
    }
    Ok(value)
}

/// The facts whose company occurs in `resume_text` (case-insensitive, Unicode
/// lowercase), at most [`MAX_FACTS_PER_RESUME`], in the order given. Pure, so
/// the renderer's mirror of it can be pinned against the same cases.
pub fn filter_for_resume(facts: Vec<AchievementFact>, resume_text: &str) -> Vec<AchievementFact> {
    let haystack = resume_text.to_lowercase();
    facts
        .into_iter()
        .filter(|f| !f.company.is_empty() && haystack.contains(&f.company.to_lowercase()))
        .take(MAX_FACTS_PER_RESUME)
        .collect()
}

pub struct AchievementFactStore {
    conn: Mutex<Connection>,
}

const COLUMNS: &str = "id, company, title, text, created_at, updated_at";

impl AchievementFactStore {
    const MIGRATIONS: &'static [Migration] = &[Migration {
        name: "create_achievement_facts",
        up: |conn| {
            conn.execute_batch(
                "CREATE TABLE IF NOT EXISTS achievement_facts (
                    id         TEXT PRIMARY KEY,
                    company    TEXT NOT NULL,
                    title      TEXT NOT NULL DEFAULT '',
                    text       TEXT NOT NULL,
                    created_at INTEGER NOT NULL DEFAULT 0,
                    updated_at INTEGER NOT NULL DEFAULT 0
                );",
            )
        },
    }];

    pub fn open(data_dir: &Path) -> AppResult<Self> {
        std::fs::create_dir_all(data_dir)?;
        let mut conn = crate::db::open(&data_dir.join("achievement_facts.db"))?;
        run_migrations(&mut conn, Self::MIGRATIONS)?;
        Ok(Self {
            conn: Mutex::new(conn),
        })
    }

    pub fn clear_all(&self) -> AppResult<()> {
        self.conn
            .lock()
            .execute("DELETE FROM achievement_facts", [])?;
        Ok(())
    }

    /// Every fact, sorted by company, title, then creation time.
    pub fn list(&self) -> AppResult<Vec<AchievementFact>> {
        let conn = self.conn.lock();
        let mut stmt = conn.prepare(&format!("SELECT {COLUMNS} FROM achievement_facts"))?;
        let mut facts = stmt
            .query_map([], row_to_fact)?
            .collect::<rusqlite::Result<Vec<_>>>()?;
        facts.sort_by_cached_key(|f| {
            (
                f.company.to_lowercase(),
                f.title.to_lowercase(),
                f.created_at,
            )
        });
        Ok(facts)
    }

    /// Facts for the roles a résumé holds; see [`filter_for_resume`]. A store
    /// read failure yields none: generation then simply has no facts to use.
    pub fn facts_for_resume(&self, resume_text: &str) -> Vec<AchievementFact> {
        match self.list() {
            Ok(facts) => filter_for_resume(facts, resume_text),
            Err(e) => {
                log::warn!("[achievement_facts] read failed: {}", e.code());
                Vec::new()
            }
        }
    }

    /// Insert a new fact (`id` absent) or update the one with `id`; an unknown
    /// id is a validation error. Returns the stored fact.
    pub fn save(
        &self,
        id: Option<&str>,
        company: &str,
        title: &str,
        text: &str,
    ) -> AppResult<AchievementFact> {
        let company = checked("company", company, MAX_COMPANY_CHARS, true)?;
        let title = checked("title", title, MAX_TITLE_CHARS, false)?;
        let text = checked("text", text, MAX_TEXT_CHARS, true)?;
        let now = now_ms();
        let conn = self.conn.lock();
        let id = match id.filter(|i| !i.is_empty()) {
            Some(id) => {
                let changed = conn.execute(
                    "UPDATE achievement_facts SET company = ?2, title = ?3, text = ?4,
                     updated_at = ?5 WHERE id = ?1",
                    params![id, company, title, text, ts_to_db(now)],
                )?;
                if changed == 0 {
                    return Err(AppError::Validation("achievement fact not found".into()));
                }
                id.to_string()
            }
            None => {
                let count: i64 =
                    conn.query_row("SELECT COUNT(*) FROM achievement_facts", [], |r| r.get(0))?;
                if count as usize >= MAX_FACTS {
                    return Err(AppError::Validation(format!(
                        "at most {MAX_FACTS} achievement facts can be saved"
                    )));
                }
                let id = make_id();
                conn.execute(
                    "INSERT INTO achievement_facts (id, company, title, text, created_at, updated_at)
                     VALUES (?1, ?2, ?3, ?4, ?5, ?5)",
                    params![id, company, title, text, ts_to_db(now)],
                )?;
                id
            }
        };
        conn.query_row(
            &format!("SELECT {COLUMNS} FROM achievement_facts WHERE id = ?1"),
            params![id],
            row_to_fact,
        )
        .map_err(AppError::from)
    }

    /// Delete one fact; an absent id is not an error.
    pub fn remove(&self, id: &str) -> AppResult<()> {
        self.conn
            .lock()
            .execute("DELETE FROM achievement_facts WHERE id = ?1", params![id])?;
        Ok(())
    }
}

fn make_id() -> String {
    format!("fact-{}-{}", now_ms(), &Uuid::new_v4().to_string()[..8])
}

fn row_to_fact(row: &rusqlite::Row) -> rusqlite::Result<AchievementFact> {
    Ok(AchievementFact {
        id: row.get(0)?,
        company: row.get(1)?,
        title: row.get(2)?,
        text: row.get(3)?,
        created_at: ts_from_db(row.get::<_, i64>(4)?),
        updated_at: ts_from_db(row.get::<_, i64>(5)?),
    })
}

impl DataStore for AchievementFactStore {
    fn key(&self) -> &'static str {
        "achievementFacts"
    }

    fn export(&self) -> serde_json::Value {
        serde_json::json!(self.list().unwrap_or_default())
    }

    /// Replace semantics. A backup is untrusted: rows are cleaned, a row that
    /// breaks the caps or lacks a company/text is skipped, and rows past
    /// [`MAX_FACTS`] are dropped, so one bad value never fails the restore.
    fn import(&self, data: &serde_json::Value) -> AppResult<usize> {
        let items = data
            .as_array()
            .ok_or("achievementFacts: expected an array")?;
        let records: Vec<AchievementFact> = items
            .iter()
            .map(|item| serde_json::from_value::<AchievementFact>(item.clone()))
            .collect::<Result<_, _>>()
            .map_err(AppError::from)?;
        let records: Vec<AchievementFact> = records
            .into_iter()
            .filter(|r| !r.id.is_empty())
            .filter_map(|r| {
                Some(AchievementFact {
                    company: checked("company", &r.company, MAX_COMPANY_CHARS, true).ok()?,
                    title: checked("title", &r.title, MAX_TITLE_CHARS, false).ok()?,
                    text: checked("text", &r.text, MAX_TEXT_CHARS, true).ok()?,
                    ..r
                })
            })
            .take(MAX_FACTS)
            .collect();

        let mut guard = self.conn.lock();
        let tx = guard.transaction()?;
        tx.execute("DELETE FROM achievement_facts", [])?;
        for r in &records {
            tx.execute(
                "INSERT OR REPLACE INTO achievement_facts
                 (id, company, title, text, created_at, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
                params![
                    r.id,
                    r.company,
                    r.title,
                    r.text,
                    ts_to_db(r.created_at),
                    ts_to_db(r.updated_at)
                ],
            )?;
        }
        tx.commit()?;
        Ok(records.len())
    }
}

#[cfg(test)]
mod tests;
