//! Reads and writes of [`CompanyContactStore`]; every string is clamped at this
//! boundary (CWE-770) and every multi-row write is one transaction.

use rusqlite::{params, Connection, OptionalExtension, Row};

use super::{
    clamp_field, clamp_to, clean_url, validate_email, Company, CompanyContactStore, SavedCompany,
    SavedContact, MAX_NOTES_BYTES, SOURCES,
};
use crate::db::{now_ms, ts_from_db, ts_to_db};
use crate::error::{AppError, AppResult};

const COMPANY_COLS: &str = "id, name, website, address, lat, lon, category, osm_url, created_at";
const CONTACT_COLS: &str =
    "id, company_id, name, role, email, source, source_url, notes, created_at";

fn company_from_row(row: &Row) -> rusqlite::Result<Company> {
    Ok(Company {
        id: row.get(0)?,
        name: row.get(1)?,
        website: row.get(2)?,
        address: row.get(3)?,
        lat: row.get(4)?,
        lon: row.get(5)?,
        category: row.get(6)?,
        osm_url: row.get(7)?,
        created_at: ts_from_db(row.get(8)?),
    })
}

fn contact_from_row(row: &Row) -> rusqlite::Result<SavedContact> {
    Ok(SavedContact {
        id: row.get(0)?,
        company_id: row.get(1)?,
        name: row.get(2)?,
        role: row.get(3)?,
        email: row.get(4)?,
        source: row.get(5)?,
        source_url: row.get(6)?,
        notes: row.get(7)?,
        created_at: ts_from_db(row.get(8)?),
    })
}

/// Coordinates are valid WGS84 or nothing.
fn clean_coord(v: Option<f64>, limit: f64) -> Option<f64> {
    v.filter(|v| v.is_finite() && v.abs() <= limit)
}

/// Insert-or-find a company by `(lower name, website)`; returns its id. With
/// `want_id` the row is created under that id when it is free (backup restore
/// keeps ids); a colliding id falls back to a fresh one.
pub(super) fn upsert_company(
    conn: &Connection,
    c: &Company,
    created_at: i64,
    want_id: Option<i64>,
) -> AppResult<i64> {
    let (name, website) = (clamp_field(&c.name), clean_url(&c.website));
    if name.is_empty() {
        return Err(AppError::Validation("Company name is required".to_string()));
    }
    for id in [want_id.filter(|id| *id > 0), None] {
        conn.execute(
            "INSERT OR IGNORE INTO companies
                (id, name, website, address, lat, lon, category, osm_url, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
            params![
                id,
                name,
                website,
                clamp_field(&c.address),
                clean_coord(c.lat, 90.0),
                clean_coord(c.lon, 180.0),
                clamp_field(&c.category),
                clean_url(&c.osm_url),
                created_at
            ],
        )?;
        let found = conn
            .query_row(
                "SELECT id FROM companies WHERE lower(name) = lower(?1) AND website = ?2",
                params![name, website],
                |r| r.get(0),
            )
            .optional()?;
        if let Some(found) = found {
            return Ok(found);
        }
    }
    Err(AppError::Storage("Could not store the company".to_string()))
}

/// Validate and insert one contact under `company_id`; a duplicate (same
/// email, or same name+role when there is no email) returns the existing row.
pub(super) fn insert_contact(
    conn: &Connection,
    company_id: i64,
    k: &SavedContact,
    created_at: i64,
    want_id: Option<i64>,
) -> AppResult<SavedContact> {
    let email = clamp_field(&k.email);
    validate_email(&email)?;
    let name = clamp_field(&k.name);
    if name.is_empty() && email.is_empty() {
        return Err(AppError::Validation(
            "A contact needs a name or an email".to_string(),
        ));
    }
    if !SOURCES.contains(&k.source.as_str()) {
        return Err(AppError::Validation("Unknown contact source".to_string()));
    }
    let role = clamp_field(&k.role);
    for id in [want_id.filter(|id| *id > 0), None] {
        conn.execute(
            "INSERT OR IGNORE INTO contacts
                (id, company_id, name, role, email, source, source_url, notes, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
            params![
                id,
                company_id,
                name,
                role,
                email,
                k.source,
                clean_url(&k.source_url),
                clamp_to(&k.notes, MAX_NOTES_BYTES),
                created_at
            ],
        )?;
        let found = conn
            .query_row(
                &format!(
                    "SELECT {CONTACT_COLS} FROM contacts WHERE company_id = ?1 AND
                     ((?4 <> '' AND lower(email) = lower(?4))
                      OR (?4 = '' AND email = '' AND lower(name) = lower(?2) AND lower(role) = lower(?3)))"
                ),
                params![company_id, name, role, email],
                contact_from_row,
            )
            .optional()?;
        if let Some(found) = found {
            return Ok(found);
        }
    }
    Err(AppError::Storage("Could not store the contact".to_string()))
}

impl CompanyContactStore {
    /// Save `contact` under `company`, creating the company on first use. A
    /// duplicate contact is returned unchanged instead of stored twice.
    pub fn save(&self, company: &Company, contact: &SavedContact) -> AppResult<SavedContact> {
        let now = ts_to_db(now_ms());
        let mut guard = self.conn.lock();
        let tx = guard.transaction()?;
        let company_id = upsert_company(&tx, company, now, None)?;
        let saved = insert_contact(&tx, company_id, contact, now, None)?;
        tx.commit()?;
        Ok(saved)
    }

    /// Every saved company (newest first) with its contacts (oldest first).
    pub fn list(&self) -> AppResult<Vec<SavedCompany>> {
        let conn = self.conn.lock();
        let mut stmt = conn.prepare(&format!(
            "SELECT {CONTACT_COLS} FROM contacts ORDER BY created_at, id"
        ))?;
        let contacts: Vec<SavedContact> = stmt
            .query_map([], contact_from_row)?
            .collect::<Result<_, _>>()?;
        let mut stmt = conn.prepare(&format!(
            "SELECT {COMPANY_COLS} FROM companies ORDER BY created_at DESC, id DESC"
        ))?;
        let companies: Vec<Company> = stmt
            .query_map([], company_from_row)?
            .collect::<Result<_, _>>()?;
        Ok(companies
            .into_iter()
            .map(|company| SavedCompany {
                contacts: contacts
                    .iter()
                    .filter(|c| c.company_id == company.id)
                    .cloned()
                    .collect(),
                company,
            })
            .collect())
    }

    pub fn delete_contact(&self, id: i64) -> AppResult<()> {
        self.conn
            .lock()
            .execute("DELETE FROM contacts WHERE id = ?1", [id])?;
        Ok(())
    }

    /// Delete a company; its contacts follow by cascade.
    pub fn delete_company(&self, id: i64) -> AppResult<()> {
        self.conn
            .lock()
            .execute("DELETE FROM companies WHERE id = ?1", [id])?;
        Ok(())
    }

    pub fn update_notes(&self, contact_id: i64, notes: &str) -> AppResult<()> {
        let n = self.conn.lock().execute(
            "UPDATE contacts SET notes = ?2 WHERE id = ?1",
            params![contact_id, clamp_to(notes, MAX_NOTES_BYTES)],
        )?;
        if n == 0 {
            return Err(AppError::Validation("Contact not found".to_string()));
        }
        Ok(())
    }

    /// Backup restore: replace everything, keeping ids where free. Atomic.
    /// Companies resolve through the same upsert as `save`, so one that
    /// collides on the unique index merges and its contacts follow it.
    pub(super) fn replace_all(&self, rows: &[SavedCompany]) -> AppResult<()> {
        let mut guard = self.conn.lock();
        let tx = guard.transaction()?;
        tx.execute("DELETE FROM companies", [])?;
        for row in rows {
            let c = &row.company;
            if clamp_field(&c.name).is_empty() {
                continue;
            }
            let company_id = upsert_company(&tx, c, ts_to_db(c.created_at), Some(c.id))?;
            for k in &row.contacts {
                // A hand-edited bundle must not smuggle a bad row in.
                match insert_contact(&tx, company_id, k, ts_to_db(k.created_at), Some(k.id)) {
                    Err(AppError::Validation(_)) => {
                        log::warn!("[company_contacts] skipped an invalid contact on restore");
                    }
                    other => {
                        other?;
                    }
                }
            }
        }
        tx.commit()?;
        Ok(())
    }
}
