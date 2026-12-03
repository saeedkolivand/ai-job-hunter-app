//! The optional self-hosted sync's per-record view of `companyContacts`
//! (ADR-051): one record per company with its contacts nested inside. The
//! record id is the natural key `(lower name, website)`, never the local
//! INTEGER id, which differs per device. Received contacts are merged into
//! the local company (by email, or name+role without one), never replaced.

use rusqlite::{params, OptionalExtension, Transaction};
use serde_json::Value;

use super::ops::{contact_key, insert_contact, put_tombstone, upsert_company};
use super::research;
use super::{clamp_field, clamp_to, Company, CompanyContactStore, SavedCompany, MAX_NOTES_BYTES};
use crate::data_store::{composite_id, parse_record, split_id, DataStore, SyncRecord, SyncSection};
use crate::db::{now_ms, ts_to_db};
use crate::error::{AppError, AppResult};

/// SQLite's `lower()` folds ASCII only; the key must match the unique index.
fn key_of(company: &Company) -> String {
    composite_id(&[&company.name.to_ascii_lowercase(), &company.website])
}

/// Per-record cap on received tombstones (CWE-770).
const MAX_TOMBSTONES: usize = 1000;

type ContactRow = (i64, String, String, String, i64);

/// Merge one received contact set into `company_id`: deletions first (a
/// tombstone removes a contact that is not newer than it), then additions
/// (skipped when an equal-or-later tombstone covers them). `adopt_notes` lets
/// the received notes replace those of a contact that matched a local one.
fn merge_row(
    tx: &Transaction,
    company_id: i64,
    row: &SavedCompany,
    at: &dyn Fn(u64) -> i64,
    adopt_notes: bool,
) -> AppResult<()> {
    for t in row.deleted_contacts.iter().take(MAX_TOMBSTONES) {
        let deleted_at = at(t.deleted_at);
        put_tombstone(tx, company_id, &t.key, deleted_at)?;
        let mut stmt = tx.prepare(
            "SELECT id, name, role, email, created_at FROM contacts WHERE company_id = ?1",
        )?;
        let rows: Vec<ContactRow> = stmt
            .query_map([company_id], |r| {
                Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?))
            })?
            .collect::<Result<_, _>>()?;
        for (id, name, role, email, created) in rows {
            if contact_key(&name, &role, &email) == t.key && created <= deleted_at {
                tx.execute("DELETE FROM contacts WHERE id = ?1", [id])?;
            }
        }
    }
    for k in &row.contacts {
        let created = at(k.created_at);
        let key = contact_key(
            &clamp_field(&k.name),
            &clamp_field(&k.role),
            &clamp_field(&k.email),
        );
        let tomb: Option<i64> = tx
            .query_row(
                "SELECT deleted_at FROM contact_tombstones WHERE company_id = ?1 AND key = ?2",
                params![company_id, key],
                |r| r.get(0),
            )
            .optional()?;
        match tomb {
            Some(d) if d >= created => continue,
            // Re-added after the deletion: the newer add wins.
            Some(_) => {
                tx.execute(
                    "DELETE FROM contact_tombstones WHERE company_id = ?1 AND key = ?2",
                    params![company_id, key],
                )?;
            }
            None => {}
        }
        match insert_contact(tx, company_id, k, created, None) {
            Ok(found) => {
                let notes = clamp_to(&k.notes, MAX_NOTES_BYTES);
                if adopt_notes && found.notes != notes {
                    tx.execute(
                        "UPDATE contacts SET notes = ?2 WHERE id = ?1",
                        params![found.id, notes],
                    )?;
                }
            }
            Err(AppError::Validation(_)) => {}
            Err(e) => return Err(e),
        }
    }
    Ok(())
}

impl CompanyContactStore {
    fn apply(&self, id: &str, payload: &Value, adopt_notes: bool) -> AppResult<()> {
        split_id(id, 2)?;
        let row: SavedCompany = parse_record(payload)?;
        let now = ts_to_db(now_ms());
        let at = |ms: u64| if ms == 0 { now } else { ts_to_db(ms) };
        let mut guard = self.conn.lock();
        let tx = guard.transaction()?;
        let company_id = upsert_company(&tx, &row.company, at(row.company.created_at), None)?;
        merge_row(&tx, company_id, &row, &at, adopt_notes)?;
        if let Some(r) = &row.research {
            // Newest run wins; an invalid or oversized one is not worth failing the record.
            if research::put(&tx, company_id, r, true).is_err() {
                log::warn!("[company_contacts] skipped an invalid received research result");
            }
        }
        tx.commit()?;
        Ok(())
    }
}

impl SyncSection for CompanyContactStore {
    fn section(&self) -> &'static str {
        self.key()
    }

    fn schema_version(&self) -> u32 {
        Self::MIGRATIONS.len() as u32
    }

    fn sync_records(&self) -> AppResult<Vec<SyncRecord>> {
        Ok(self
            .list_full()?
            .into_iter()
            .map(|mut row| {
                // Local ids mean nothing on another device.
                row.company.id = 0;
                for k in &mut row.contacts {
                    k.id = 0;
                    k.company_id = 0;
                }
                SyncRecord {
                    id: key_of(&row.company),
                    payload: serde_json::json!(row),
                }
            })
            .collect())
    }

    fn merges_received(&self) -> bool {
        true
    }

    fn upsert_record(&self, id: &str, payload: &Value) -> AppResult<()> {
        self.apply(id, payload, true)
    }

    /// A received record that lost the envelope order: its contacts and
    /// deletions still merge, but it must not overwrite newer local notes.
    fn merge_record(&self, id: &str, payload: &Value) -> AppResult<()> {
        self.apply(id, payload, false)
    }

    fn delete_record(&self, id: &str) -> AppResult<()> {
        let key = split_id(id, 2)?;
        self.conn.lock().execute(
            "DELETE FROM companies WHERE lower(name) = ?1 AND website = ?2",
            rusqlite::params![key[0], key[1]],
        )?;
        Ok(())
    }
}
