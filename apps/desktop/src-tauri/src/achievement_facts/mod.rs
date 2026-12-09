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

pub const MIN_COMPANY_CHARS: usize = 2;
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

/// Unicode format (Cf) characters that carry no visible text but can hide or reorder it:
/// bidi controls, zero-width characters, the BOM, and the tag block. Dropped by [`clean`].
fn is_format_char(c: char) -> bool {
    matches!(c,
        '\u{00AD}' | '\u{061C}' | '\u{180E}'
        | '\u{200B}'..='\u{200F}'
        | '\u{202A}'..='\u{202E}'
        | '\u{2060}'..='\u{2064}'
        | '\u{2066}'..='\u{206F}'
        | '\u{FEFF}'
        | '\u{FFF9}'..='\u{FFFB}'
        | '\u{E0000}'..='\u{E007F}')
}

/// Normalise user text: control (Cc), line/paragraph separator (Zl, Zp) and every
/// whitespace char becomes ONE space (never deleted: deleting would fuse the halves of a
/// split `</fact>` into a live tag); format chars (see [`is_format_char`]) are dropped;
/// runs of spaces collapse; the result is trimmed.
fn clean(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len().min(1024));
    let mut pending_space = false;
    for c in raw.chars() {
        if is_format_char(c) {
            continue;
        }
        if c.is_control() || c.is_whitespace() || c == '\u{2028}' || c == '\u{2029}' {
            pending_space = !out.is_empty();
            continue;
        }
        if pending_space {
            out.push(' ');
            pending_space = false;
        }
        out.push(c);
    }
    out
}

fn checked(label: &str, raw: &str, min: usize, max: usize) -> AppResult<String> {
    // A char is at most 4 bytes, so anything longer cannot fit: refuse before allocating.
    if raw.len() > max * 4 {
        return Err(AppError::Validation(format!(
            "{label} must be at most {max} characters"
        )));
    }
    let value = clean(raw);
    let n = value.chars().count();
    if n < min {
        return Err(AppError::Validation(if min == 0 {
            format!("{label} is required")
        } else {
            format!("{label} must be at least {min} characters")
        }));
    }
    if n > max {
        return Err(AppError::Validation(format!(
            "{label} must be at most {max} characters"
        )));
    }
    Ok(value)
}

fn clean_fields(company: &str, title: &str, text: &str) -> AppResult<(String, String, String)> {
    Ok((
        checked("company", company, MIN_COMPANY_CHARS, MAX_COMPANY_CHARS)?,
        checked("title", title, 0, MAX_TITLE_CHARS)?,
        checked("text", text, 1, MAX_TEXT_CHARS)?,
    ))
}

/// A stored id: 1-64 chars of `[A-Za-z0-9_-]` (what [`make_id`] generates).
fn valid_id(id: &str) -> bool {
    (1..=64).contains(&id.len())
        && id
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'-')
}

fn is_word_char(c: char) -> bool {
    c.is_alphanumeric()
}

/// True when `needle` occurs in `haystack` with a non-alphanumeric char (or the string
/// edge) on both sides. Both arguments are already lowercased.
fn contains_word(haystack: &str, needle: &str) -> bool {
    haystack.match_indices(needle).any(|(i, m)| {
        let before = haystack[..i].chars().next_back();
        let after = haystack[i + m.len()..].chars().next();
        !before.is_some_and(is_word_char) && !after.is_some_and(is_word_char)
    })
}

/// The facts whose company occurs in `resume_text`, at most [`MAX_FACTS_PER_RESUME`], in
/// the order given. Pure, so the renderer's mirror of it can be pinned against the same cases.
///
/// Exact semantics (the TS mirror must match): both sides are lowercased with Unicode
/// `to_lowercase`; a company matches when its lowercase form occurs in the lowercase résumé
/// text as a WHOLE WORD run, meaning the character before the occurrence and the one after it
/// are each absent (text edge) or not Unicode-alphanumeric (`char::is_alphanumeric`: letters
/// and digits of any script, so `ü` counts as a letter). Any occurrence qualifies. Companies
/// shorter than [`MIN_COMPANY_CHARS`] never match. No Unicode normalisation or whitespace
/// folding is applied beyond what [`clean`] did at save time.
pub fn filter_for_resume(facts: Vec<AchievementFact>, resume_text: &str) -> Vec<AchievementFact> {
    let haystack = resume_text.to_lowercase();
    facts
        .into_iter()
        .filter(|f| {
            f.company.chars().count() >= MIN_COMPANY_CHARS
                && contains_word(&haystack, &f.company.to_lowercase())
        })
        .take(MAX_FACTS_PER_RESUME)
        .collect()
}

mod ground;
pub use ground::{experience_text, ground_source, names_company};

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

    /// Like [`DataStore::export`], but a failed read is an error, so a backup can leave the
    /// section out instead of exporting an empty one that a restore would apply as a wipe.
    pub fn try_export(&self) -> AppResult<serde_json::Value> {
        Ok(serde_json::json!(self.list()?))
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
        let (company, title, text) = clean_fields(company, title, text)?;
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
        self.try_export().unwrap_or_else(|e| {
            log::warn!("[achievement_facts] export read failed: {}", e.code());
            serde_json::json!([])
        })
    }

    /// Replace semantics. A backup is untrusted: each row is parsed on its own and cleaned
    /// and capped exactly like [`Self::save`]; a row that does not parse, has an id outside
    /// `[A-Za-z0-9_-]{1,64}`, repeats an earlier id, or breaks the caps is skipped, and rows
    /// past [`MAX_FACTS`] are dropped, so one bad value never fails the restore. A non-array payload,
    /// or a non-empty array with no valid row (a corrupt or tampered bundle), is an error and
    /// leaves the store untouched; an empty array clears it.
    fn import(&self, data: &serde_json::Value) -> AppResult<usize> {
        let items = data
            .as_array()
            .ok_or("achievementFacts: expected an array")?;
        // Parsed row by row: one malformed row is skipped, never the whole section.
        let mut seen = std::collections::HashSet::new();
        let records: Vec<AchievementFact> = items
            .iter()
            .filter_map(|item| serde_json::from_value::<AchievementFact>(item.clone()).ok())
            .filter(|r| valid_id(&r.id))
            .filter_map(|r| {
                let (company, title, text) = clean_fields(&r.company, &r.title, &r.text).ok()?;
                Some(AchievementFact {
                    company,
                    title,
                    text,
                    ..r
                })
            })
            .filter(|r| seen.insert(r.id.clone()))
            .take(MAX_FACTS)
            .collect();

        if records.is_empty() && !items.is_empty() {
            return Err(AppError::Validation(
                "achievementFacts: no valid rows in the backup".into(),
            ));
        }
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
