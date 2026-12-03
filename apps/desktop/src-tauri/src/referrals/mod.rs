//! Manual referral helper — a local-only store of "referral contacts" (people
//! the user wants to ask for a referral at a target company).
//!
//! There is **no LinkedIn scraping** in this feature: every person detail is
//! entered manually by the user, and `linkedin_url` is just an optional free-text
//! field — never fetched. Persistence mirrors [`crate::ai_generations`]: a
//! multi-row SQLite table opened with the shared migration runner, indexed by
//! `job_url` so a found job's referral contacts can be listed cheaply.

use std::path::Path;

use parking_lot::Mutex;
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::data_store::DataStore;
use crate::db::{now_ms, run_migrations, ts_from_db, ts_to_db, Migration};
use crate::error::{AppError, AppResult};

/// One locally-stored referral contact. Optional drafts/notes are empty strings
/// on the wire when unset (the renderer treats `""` as "none").
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReferralContact {
    pub id: String,
    /// The job this referral targets (links to the autopilot found job; indexed).
    pub job_url: String,
    pub company_name: String,
    pub person_name: String,
    #[serde(default)]
    pub person_role: String,
    /// Manual free text — never fetched/scraped.
    #[serde(default)]
    pub linkedin_url: String,
    #[serde(default)]
    pub email_draft: String,
    #[serde(default)]
    pub message_draft: String,
    #[serde(default)]
    pub invite_note_draft: String,
    /// `'email' | 'linkedin_message' | 'connection_note'`.
    pub channel: String,
    /// `'draft' | 'sent' | 'replied'`.
    pub status: String,
    #[serde(default)]
    pub notes: String,
    /// `'referral' | 'recruiter' | 'hiring_manager' | 'follow_up' | 'thank_you' | 'cold_intro'`.
    /// A `cold_intro` row has an empty `job_url` and is listed by company.
    /// Absent on older backups / sync payloads, which are all referrals.
    #[serde(default = "default_purpose")]
    pub purpose: String,
    /// Cold-intro recipient (third-party PII); `''` when unset or on older rows.
    #[serde(default)]
    pub recipient_email: String,
    pub created_at: u64,
    pub updated_at: u64,
}

/// The purpose of every row written before the column existed.
pub const DEFAULT_PURPOSE: &str = "referral";

/// Purposes a row may carry; `referral` is the original referral helper.
pub const ALLOWED_PURPOSES: &[&str] = &[
    DEFAULT_PURPOSE,
    "recruiter",
    "hiring_manager",
    "follow_up",
    "thank_you",
    "cold_intro",
];

/// Empty, or a plausible address: contains `@`, no whitespace, at most 254 chars.
fn valid_recipient_email(e: &str) -> bool {
    e.is_empty() || (e.len() <= 254 && e.contains('@') && !e.contains(char::is_whitespace))
}

fn default_purpose() -> String {
    DEFAULT_PURPOSE.to_string()
}

pub struct ReferralStore {
    conn: Mutex<Connection>,
}

impl ReferralStore {
    const MIGRATIONS: &'static [Migration] = &[
        Migration {
            name: "create_referrals",
            up: |conn| {
                conn.execute_batch(
                    "CREATE TABLE IF NOT EXISTS referrals (
                    id                TEXT PRIMARY KEY,
                    job_url           TEXT NOT NULL DEFAULT '',
                    company_name      TEXT NOT NULL DEFAULT '',
                    person_name       TEXT NOT NULL DEFAULT '',
                    person_role       TEXT NOT NULL DEFAULT '',
                    linkedin_url      TEXT NOT NULL DEFAULT '',
                    email_draft       TEXT NOT NULL DEFAULT '',
                    message_draft     TEXT NOT NULL DEFAULT '',
                    invite_note_draft TEXT NOT NULL DEFAULT '',
                    channel           TEXT NOT NULL DEFAULT 'email',
                    status            TEXT NOT NULL DEFAULT 'draft',
                    notes             TEXT NOT NULL DEFAULT '',
                    created_at        INTEGER NOT NULL DEFAULT 0,
                    updated_at        INTEGER NOT NULL DEFAULT 0
                );
                CREATE INDEX IF NOT EXISTS idx_referrals_job_url
                    ON referrals(job_url);",
                )
            },
        },
        Migration {
            name: "add_referrals_purpose",
            up: |conn| {
                conn.execute_batch(
                    "ALTER TABLE referrals ADD COLUMN purpose TEXT NOT NULL DEFAULT 'referral';",
                )
            },
        },
        Migration {
            name: "add_referrals_recipient_email",
            up: |conn| {
                conn.execute_batch(
                    "ALTER TABLE referrals ADD COLUMN recipient_email TEXT NOT NULL DEFAULT '';",
                )
            },
        },
    ];

    pub fn open(data_dir: &Path) -> AppResult<Self> {
        std::fs::create_dir_all(data_dir)?;
        let path = data_dir.join("referrals.db");
        let mut conn = crate::db::open(&path)?;
        run_migrations(&mut conn, Self::MIGRATIONS)?;
        Ok(Self {
            conn: Mutex::new(conn),
        })
    }

    pub fn clear_all(&self) -> AppResult<()> {
        self.conn.lock().execute("DELETE FROM referrals", [])?;
        Ok(())
    }

    /// All contacts, most-recently-updated first.
    pub fn list(&self) -> Vec<ReferralContact> {
        let conn = self.conn.lock();
        conn.prepare(
            "SELECT id, job_url, company_name, person_name, person_role, linkedin_url,
                    email_draft, message_draft, invite_note_draft, channel, status, notes,
                    created_at, updated_at, purpose, recipient_email
             FROM referrals ORDER BY updated_at DESC",
        )
        .ok()
        .and_then(|mut stmt| {
            stmt.query_map([], row_to_record)
                .ok()
                .map(|rows| rows.filter_map(|r| r.ok()).collect())
        })
        .unwrap_or_default()
    }

    /// Contacts linked to `job_url`, most-recently-updated first.
    pub fn list_by_job(&self, job_url: &str) -> Vec<ReferralContact> {
        // A cold_intro row has no job url; an empty url names no job.
        if job_url.is_empty() {
            return Vec::new();
        }
        let conn = self.conn.lock();
        conn.prepare(
            "SELECT id, job_url, company_name, person_name, person_role, linkedin_url,
                    email_draft, message_draft, invite_note_draft, channel, status, notes,
                    created_at, updated_at, purpose, recipient_email
             FROM referrals WHERE job_url = ?1 ORDER BY updated_at DESC",
        )
        .ok()
        .and_then(|mut stmt| {
            stmt.query_map(params![job_url], row_to_record)
                .ok()
                .map(|rows| rows.filter_map(|r| r.ok()).collect())
        })
        .unwrap_or_default()
    }

    /// Insert (when `rec.id` is new) or overwrite an existing row by id. The
    /// caller sets `updated_at` on every write and supplies a `created_at` for
    /// fresh inserts; on conflict the existing row's `created_at` is kept
    /// atomically in SQL (`COALESCE(referrals.created_at, excluded.created_at)`),
    /// so `created_at` is immutable-after-insert with no read-then-write race.
    ///
    /// An EMPTY `rec.purpose` means "not supplied": a true insert stores
    /// `referral`, an update keeps the stored value (both in SQL, atomically).
    pub fn upsert(&self, rec: &ReferralContact) -> AppResult<()> {
        if !rec.purpose.is_empty() && !ALLOWED_PURPOSES.contains(&rec.purpose.as_str()) {
            return Err("invalid purpose".into());
        }
        if !valid_recipient_email(&rec.recipient_email) {
            return Err("invalid recipient email".into());
        }
        let conn = self.conn.lock();
        conn.execute(
            "INSERT INTO referrals
             (id, job_url, company_name, person_name, person_role, linkedin_url,
              email_draft, message_draft, invite_note_draft, channel, status, notes,
              created_at, updated_at, purpose, recipient_email)
             VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,COALESCE(NULLIF(?15, ''), 'referral'),?16)
             ON CONFLICT(id) DO UPDATE SET
              job_url = ?2, company_name = ?3, person_name = ?4, person_role = ?5,
              linkedin_url = ?6, email_draft = ?7, message_draft = ?8,
              invite_note_draft = ?9, channel = ?10, status = ?11, notes = ?12,
              created_at = COALESCE(referrals.created_at, excluded.created_at),
              updated_at = ?14, purpose = COALESCE(NULLIF(?15, ''), referrals.purpose),
              recipient_email = COALESCE(NULLIF(?16, ''), referrals.recipient_email)",
            params![
                rec.id,
                rec.job_url,
                rec.company_name,
                rec.person_name,
                rec.person_role,
                rec.linkedin_url,
                rec.email_draft,
                rec.message_draft,
                rec.invite_note_draft,
                rec.channel,
                rec.status,
                rec.notes,
                ts_to_db(rec.created_at),
                ts_to_db(rec.updated_at),
                rec.purpose,
                rec.recipient_email,
            ],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }

    /// One contact by id (the stored row, with its resolved purpose).
    pub fn get(&self, id: &str) -> Option<ReferralContact> {
        let conn = self.conn.lock();
        conn.query_row(
            "SELECT id, job_url, company_name, person_name, person_role, linkedin_url,
                    email_draft, message_draft, invite_note_draft, channel, status, notes,
                    created_at, updated_at, purpose, recipient_email
             FROM referrals WHERE id = ?1",
            params![id],
            row_to_record,
        )
        .ok()
    }

    /// [`ReferralStore::upsert`], then the stored row (so the caller sees the resolved
    /// `purpose` and `created_at`). A row that cannot be read back is an error, not a
    /// guess: the write already happened under a known id, so a retry upserts the same row.
    pub fn save(&self, rec: &ReferralContact) -> AppResult<ReferralContact> {
        self.upsert(rec)?;
        self.get(&rec.id)
            .ok_or_else(|| "referral saved but could not be read back".into())
    }

    pub fn remove(&self, id: &str) -> AppResult<()> {
        let conn = self.conn.lock();
        conn.execute("DELETE FROM referrals WHERE id = ?1", params![id])
            .map_err(|e| e.to_string())?;
        Ok(())
    }
}

/// Map a DB row (the full 16-column projection) to a record. Shared by every
/// read query so the column order lives in one place.
fn row_to_record(row: &rusqlite::Row) -> rusqlite::Result<ReferralContact> {
    Ok(ReferralContact {
        id: row.get(0)?,
        job_url: row.get(1)?,
        company_name: row.get(2)?,
        person_name: row.get(3)?,
        person_role: row.get(4)?,
        linkedin_url: row.get(5)?,
        email_draft: row.get(6)?,
        message_draft: row.get(7)?,
        invite_note_draft: row.get(8)?,
        channel: row.get(9)?,
        status: row.get(10)?,
        notes: row.get(11)?,
        created_at: ts_from_db(row.get::<_, i64>(12)?),
        updated_at: ts_from_db(row.get::<_, i64>(13)?),
        purpose: row.get(14)?,
        recipient_email: row.get(15)?,
    })
}

#[cfg(test)]
mod tests;

pub(crate) fn make_referral_id() -> String {
    format!("ref-{}-{}", now_ms(), &Uuid::new_v4().to_string()[..8])
}

/// Write one referral row (insert, or replace by id). Shared by the backup
/// import and the per-record sync upsert (`sync_section`).
fn insert_conn(conn: &Connection, rec: &ReferralContact) -> AppResult<()> {
    // Hostile-input decision: backup bundles and sync payloads are untrusted, and
    // one bad value must not fail a whole import/sync run, so an unknown purpose
    // is coerced to the default instead of rejected (the IPC path rejects it).
    let purpose = if ALLOWED_PURPOSES.contains(&rec.purpose.as_str()) {
        rec.purpose.as_str()
    } else {
        DEFAULT_PURPOSE
    };
    conn.execute(
        "INSERT OR REPLACE INTO referrals
             (id, job_url, company_name, person_name, person_role, linkedin_url,
              email_draft, message_draft, invite_note_draft, channel, status, notes,
              created_at, updated_at, purpose, recipient_email)
             VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16)",
        params![
            rec.id,
            rec.job_url,
            rec.company_name,
            rec.person_name,
            rec.person_role,
            rec.linkedin_url,
            rec.email_draft,
            rec.message_draft,
            rec.invite_note_draft,
            rec.channel,
            rec.status,
            rec.notes,
            ts_to_db(rec.created_at),
            ts_to_db(rec.updated_at),
            purpose,
            rec.recipient_email,
        ],
    )?;
    Ok(())
}

mod sync_section;

impl DataStore for ReferralStore {
    fn key(&self) -> &'static str {
        "referrals"
    }

    fn export(&self) -> serde_json::Value {
        serde_json::json!(self.list())
    }

    fn import(&self, data: &serde_json::Value) -> AppResult<usize> {
        let items = data.as_array().ok_or("referrals: expected an array")?;
        // Deserialize EVERY record before mutating the store, so a malformed row
        // aborts the import without having cleared the table.
        let records: Vec<ReferralContact> = items
            .iter()
            .map(|item| serde_json::from_value(item.clone()).map_err(AppError::from))
            .collect::<AppResult<_>>()?;

        // `DELETE` + the repopulation loop run in ONE transaction: either the
        // whole replace lands or the old rows are left untouched on any failure.
        // `Connection::transaction` needs `&mut Connection`, so take the lock and
        // call on `&mut *guard`.
        let mut guard = self.conn.lock();
        let tx = guard.transaction()?;
        tx.execute("DELETE FROM referrals", [])?;
        for rec in &records {
            insert_conn(&tx, rec)?;
        }
        tx.commit()?;
        Ok(records.len())
    }
}
