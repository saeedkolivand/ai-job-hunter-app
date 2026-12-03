//! Company-contacts store: people and inboxes the user saved for a company
//! found through the nearby-companies search.
//!
//! Distinct from [`crate::referrals`] (a contact tied to ONE job posting): here
//! a contact belongs to a company, and saving a second contact for the same
//! company reuses its row. Third-party personal data, kept locally only; every
//! contact carries the `source_url` it came from. It stays on this device and
//! travels only to the user's own sync server when sync is on
//! ([`sync_section`], ADR-051).
//!
//! Shaped like [`crate::discovered`]: `db::open` + a transactional migration
//! (ADR-022), a [`DataStore`] backup section (`companyContacts`) and a
//! `Resettable` impl registered in `commands::privacy`. Empty strings stand for
//! "absent" in every text field, so uniqueness works without NULL special cases.

use std::path::Path;

use parking_lot::Mutex;
use rusqlite::Connection;
use serde::{Deserialize, Serialize};

use crate::data_store::DataStore;
use crate::db::{run_migrations, Migration};
use crate::error::{AppError, AppResult};

mod create;
pub mod lookup;
mod ops;
pub mod research;
mod sync_section;

/// Per-field byte cap on any stored string (same convention as `discovered`).
pub const MAX_FIELD_BYTES: usize = 200;
/// Notes are free text, so they get a larger cap.
const MAX_NOTES_BYTES: usize = 2000;

/// Where a saved contact came from.
const SOURCES: &[&str] = &["website", "hunter", "manual", "osm", "registry", "wikidata"];

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Company {
    #[serde(default)]
    pub id: i64,
    pub name: String,
    #[serde(default)]
    pub website: String,
    #[serde(default)]
    pub address: String,
    #[serde(default)]
    pub lat: Option<f64>,
    #[serde(default)]
    pub lon: Option<f64>,
    #[serde(default)]
    pub category: String,
    #[serde(default)]
    pub osm_url: String,
    #[serde(default)]
    pub created_at: u64,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SavedContact {
    #[serde(default)]
    pub id: i64,
    #[serde(default)]
    pub company_id: i64,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub role: String,
    #[serde(default)]
    pub email: String,
    /// One of [`SOURCES`].
    pub source: String,
    #[serde(default)]
    pub source_url: String,
    #[serde(default)]
    pub notes: String,
    #[serde(default)]
    pub created_at: u64,
}

/// A contact deleted on some device: its natural key (see `ops::contact_key`)
/// and when. Travels with the company record so a sync receiver deletes the
/// contact too instead of handing it back.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ContactTombstone {
    pub key: String,
    pub deleted_at: u64,
}

/// A company with its saved contacts, oldest contact first.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SavedCompany {
    pub company: Company,
    #[serde(default)]
    pub contacts: Vec<SavedContact>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub deleted_contacts: Vec<ContactTombstone>,
    /// The company's cached research. Backup and sync only: the UI list
    /// ([`CompanyContactStore::list`]) leaves it out, `company_research_get` reads it.
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "research::lenient"
    )]
    pub research: Option<research::CompanyResearch>,
}

pub struct CompanyContactStore {
    conn: Mutex<Connection>,
}

/// Trim and cut `s` to `max` bytes on a UTF-8 char boundary.
fn clamp_to(s: &str, max: usize) -> String {
    let s = s.trim();
    if s.len() <= max {
        return s.to_string();
    }
    let mut end = max;
    while end > 0 && !s.is_char_boundary(end) {
        end -= 1;
    }
    s[..end].to_string()
}

fn clamp_field(s: &str) -> String {
    clamp_to(s, MAX_FIELD_BYTES)
}

/// A simple shape check, not RFC 5322: one `@`, a local part, a dotted domain,
/// and none of whitespace, control characters or `?&<>"',;` (header/markup
/// injection and list separators). Empty is not valid here.
pub fn is_valid_email(email: &str) -> bool {
    email.split_once('@').is_some_and(|(local, domain)| {
        !local.is_empty()
            && !domain.contains('@')
            && domain.contains('.')
            && !domain.starts_with('.')
            && !domain.ends_with('.')
    }) && !email
        .chars()
        .any(|c| c.is_whitespace() || c.is_control() || "?&<>\"',;".contains(c))
}

/// Empty is allowed (a contact without an email).
fn validate_email(email: &str) -> AppResult<()> {
    if email.is_empty() || is_valid_email(email) {
        Ok(())
    } else {
        Err(AppError::Validation("Invalid email address".to_string()))
    }
}

/// A link the renderer may open: http(s) or nothing.
fn clean_url(s: &str) -> String {
    let s = clamp_field(s);
    match reqwest::Url::parse(&s) {
        Ok(u) if matches!(u.scheme(), "http" | "https") => s,
        _ => String::new(),
    }
}

impl CompanyContactStore {
    const MIGRATIONS: &'static [Migration] = &[
        Migration {
            name: "create_company_contacts",
            up: |conn| {
                conn.execute_batch(
                "CREATE TABLE IF NOT EXISTS companies (
                    id         INTEGER PRIMARY KEY,
                    name       TEXT NOT NULL,
                    website    TEXT NOT NULL DEFAULT '',
                    address    TEXT NOT NULL DEFAULT '',
                    lat        REAL,
                    lon        REAL,
                    category   TEXT NOT NULL DEFAULT '',
                    osm_url    TEXT NOT NULL DEFAULT '',
                    created_at INTEGER NOT NULL
                );
                CREATE UNIQUE INDEX IF NOT EXISTS companies_name_website
                    ON companies(lower(name), website);
                CREATE TABLE IF NOT EXISTS contacts (
                    id         INTEGER PRIMARY KEY,
                    company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
                    name       TEXT NOT NULL DEFAULT '',
                    role       TEXT NOT NULL DEFAULT '',
                    email      TEXT NOT NULL DEFAULT '',
                    source     TEXT NOT NULL CHECK (source IN ('website', 'hunter', 'manual', 'osm', 'registry', 'wikidata')),
                    source_url TEXT NOT NULL DEFAULT '',
                    notes      TEXT NOT NULL DEFAULT '',
                    created_at INTEGER NOT NULL
                );
                CREATE UNIQUE INDEX IF NOT EXISTS contacts_company_email
                    ON contacts(company_id, lower(email)) WHERE email <> '';
                CREATE UNIQUE INDEX IF NOT EXISTS contacts_company_name_role
                    ON contacts(company_id, lower(name), lower(role)) WHERE email = '';",
            )
            },
        },
        // Additive and guarded: old rows are untouched, older code ignores it.
        Migration {
            name: "create_contact_tombstones",
            up: |conn| {
                conn.execute_batch(
                    "CREATE TABLE IF NOT EXISTS contact_tombstones (
                        company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
                        key        TEXT NOT NULL,
                        deleted_at INTEGER NOT NULL,
                        PRIMARY KEY (company_id, key)
                    );",
                )
            },
        },
        // Additive and guarded: one cached research result per company.
        Migration {
            name: "create_company_research",
            up: |conn| {
                conn.execute_batch(
                    "CREATE TABLE IF NOT EXISTS company_research (
                        company_id INTEGER PRIMARY KEY REFERENCES companies(id) ON DELETE CASCADE,
                        fetched_at INTEGER NOT NULL,
                        data       TEXT NOT NULL
                    );",
                )
            },
        },
    ];

    pub fn open(data_dir: &Path) -> AppResult<Self> {
        std::fs::create_dir_all(data_dir)?;
        let mut conn = crate::db::open(&data_dir.join("company_contacts.db"))?;
        // Per-connection in SQLite; the cascade delete depends on it.
        conn.pragma_update(None, "foreign_keys", true)?;
        run_migrations(&mut conn, Self::MIGRATIONS)?;
        Ok(Self {
            conn: Mutex::new(conn),
        })
    }

    /// Wipe every company, contact and cached research (factory reset).
    pub fn clear_all(&self) -> AppResult<()> {
        // Contacts and research go with their companies through the cascade.
        self.conn.lock().execute("DELETE FROM companies", [])?;
        Ok(())
    }

    /// Every company with its contacts, or the read error.
    pub fn try_export(&self) -> AppResult<serde_json::Value> {
        Ok(serde_json::json!(self.list_full()?))
    }
}

impl DataStore for CompanyContactStore {
    fn key(&self) -> &'static str {
        "companyContacts"
    }

    /// Prefer [`CompanyContactStore::try_export`]: a failed read is logged and
    /// exported as `null`, which `data_import` rejects instead of wiping the
    /// saved contacts with an empty list.
    fn export(&self) -> serde_json::Value {
        self.try_export().unwrap_or_else(|e| {
            log::warn!("[company_contacts] export failed: {}", e.code());
            serde_json::Value::Null
        })
    }

    fn import(&self, data: &serde_json::Value) -> AppResult<usize> {
        let items = data.as_array().ok_or_else(|| {
            AppError::Validation("companyContacts: expected an array".to_string())
        })?;
        // Deserialize EVERY row before mutating, so a malformed row aborts the
        // import without having cleared the table.
        let rows: Vec<SavedCompany> = items
            .iter()
            .map(|item| serde_json::from_value(item.clone()).map_err(AppError::from))
            .collect::<AppResult<_>>()?;
        self.replace_all(&rows)?;
        Ok(rows.len())
    }
}

#[cfg(test)]
mod tests;
