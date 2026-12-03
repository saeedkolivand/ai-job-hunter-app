//! A saved company without a contact: what the company page creates when the
//! user confirms a website for a company known only from applications or
//! postings, so research has a record to hang on.

use super::lookup::registrable_domain_of;
use super::ops::{company_from_row, upsert_company, COMPANY_COLS};
use super::{clean_url, Company, CompanyContactStore};
use crate::db::{now_ms, ts_to_db};
use crate::error::{AppError, AppResult};
use crate::scraping::cluster::normalize::normalize_company;

/// The saved company that already is `name` or `domain`: the same registrable
/// domain first (the stronger identity), else an equal normalized name.
fn existing<'a>(all: &'a [Company], name: &str, domain: &str) -> Option<&'a Company> {
    let key = normalize_company(name);
    let same_domain = |c: &&Company| registrable_domain_of(&c.website).is_some_and(|d| d == domain);
    all.iter().find(same_domain).or_else(|| {
        all.iter()
            .find(|c| !key.is_empty() && normalize_company(&c.name) == key)
    })
}

impl CompanyContactStore {
    /// The id of the saved company for `name` + `website`, creating it (no
    /// contact) when none matches by registrable domain or normalized name.
    /// Idempotent: a repeat call returns the same id. An existing match without
    /// a website receives the confirmed one. `Validation` unless `website` is a
    /// usable http(s) URL.
    pub fn create_company(&self, name: &str, website: &str) -> AppResult<i64> {
        if name.trim().is_empty() {
            return Err(AppError::Validation("A company name is required".into()));
        }
        let website = clean_url(website);
        let domain = registrable_domain_of(&website)
            .ok_or_else(|| AppError::Validation("A website is required".into()))?;
        let mut guard = self.conn.lock();
        let tx = guard.transaction()?;
        let all = {
            let mut stmt = tx.prepare(&format!("SELECT {COMPANY_COLS} FROM companies"))?;
            let rows = stmt.query_map([], company_from_row)?;
            rows.collect::<Result<Vec<_>, _>>()?
        };
        let id = match existing(&all, name, &domain) {
            Some(c) => {
                if c.website.is_empty() {
                    tx.execute(
                        "UPDATE companies SET website = ?1 WHERE id = ?2",
                        (&website, c.id),
                    )?;
                }
                c.id
            }
            None => {
                let company = Company {
                    id: 0,
                    name: name.to_string(),
                    website,
                    address: String::new(),
                    lat: None,
                    lon: None,
                    category: String::new(),
                    osm_url: String::new(),
                    created_at: 0,
                };
                upsert_company(&tx, &company, ts_to_db(now_ms()), None)?
            }
        };
        tx.commit()?;
        Ok(id)
    }
}

#[cfg(test)]
mod tests;
