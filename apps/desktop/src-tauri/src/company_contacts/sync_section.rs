//! The optional self-hosted sync's per-record view of `companyContacts`
//! (ADR-051): one record per company with its contacts nested inside. The
//! record id is the natural key `(lower name, website)`, never the local
//! INTEGER id, which differs per device. Received contacts are merged into
//! the local company (by email, or name+role without one), never replaced.

use serde_json::Value;

use super::ops::{insert_contact, upsert_company};
use super::{Company, CompanyContactStore, SavedCompany};
use crate::data_store::{composite_id, parse_record, split_id, DataStore, SyncRecord, SyncSection};
use crate::db::{now_ms, ts_to_db};
use crate::error::{AppError, AppResult};

/// SQLite's `lower()` folds ASCII only; the key must match the unique index.
fn key_of(company: &Company) -> String {
    composite_id(&[&company.name.to_ascii_lowercase(), &company.website])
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
            .list()?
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
        split_id(id, 2)?;
        let row: SavedCompany = parse_record(payload)?;
        let now = ts_to_db(now_ms());
        let at = |ms: u64| if ms == 0 { now } else { ts_to_db(ms) };
        let mut guard = self.conn.lock();
        let tx = guard.transaction()?;
        let company_id = upsert_company(&tx, &row.company, at(row.company.created_at), None)?;
        for k in &row.contacts {
            match insert_contact(&tx, company_id, k, at(k.created_at), None) {
                Ok(_) | Err(AppError::Validation(_)) => {}
                Err(e) => return Err(e),
            }
        }
        tx.commit()?;
        Ok(())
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
