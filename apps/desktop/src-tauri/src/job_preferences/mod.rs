use parking_lot::Mutex;
/// Job preferences store (SQLite-backed): the user's job-search location +
/// country code, tech stack, and salary expectation — a personal salary
/// figure, free text, byte-capped server-side (see `JobPreferencesStore::set`).
/// Backed up/restored via `DataStore` and wiped on factory reset via
/// `Resettable` (see `commands::privacy`), same posture as every other field
/// this store holds.
use std::path::PathBuf;

use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};

use crate::data_store::DataStore;
use crate::db::{run_migrations, Migration};
use crate::error::{AppError, AppResult};

// ── Types ─────────────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct JobPreferences {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub location: Option<String>,
    /// ISO 3166-1 alpha-2, captured alongside `location` from a picked geocode
    /// suggestion (mirrors `AutopilotTarget::country_code`) — lets a location
    /// seeded from here carry its real country instead of a scraper (the
    /// aggregator board) having to guess one. Every multi-word field here
    /// carries its OWN `#[serde(rename)]` to the camelCase name
    /// `JobPreferencesSchema` declares, rather than one `rename_all` on the
    /// struct, so each wire name — and `tech_stack`'s back-compat `alias`
    /// below — stays readable at the field it belongs to.
    #[serde(skip_serializing_if = "Option::is_none", rename = "countryCode")]
    pub country_code: Option<String>,
    /// The user's tech stack. Wire name `techStack` (#1149): the renderer's
    /// `JobPreferencesSchema` and every UI reader/writer have always used the
    /// camelCase spelling, so the old snake_case wire name made
    /// `job_preferences_get` return a field the UI could not see — and made
    /// the UI's `{...prefs, location}` save omit it, which the full-row
    /// `UPDATE` in [`set`](Self::set) then NULLed. `alias = "tech_stack"`
    /// keeps older callers (an agent/MCP body, a backup exported before this
    /// rename) deserializing unchanged.
    #[serde(
        skip_serializing_if = "Option::is_none",
        rename = "techStack",
        alias = "tech_stack"
    )]
    pub tech_stack: Option<Vec<TechStackItem>>,
    /// User-supplied salary expectation (free text, e.g. "€75,000" or "80k
    /// DOE") — the backend-readable copy of the renderer's
    /// `usePreferencesStore.applicant.salaryExpectation` (Task #30). The
    /// renderer stays the source of truth (edited in Settings → Applicant
    /// details) and pushes it here on change + once on boot; the bridge's
    /// `answers.suggest` reads it to fill a synthetic salary-question row
    /// (`extension_bridge::answers_suggest`) that a renderer-only value could
    /// never satisfy. Clamped to [`MAX_SALARY_EXPECTATION_BYTES`] in [`set`](Self::set).
    #[serde(skip_serializing_if = "Option::is_none", rename = "salaryExpectation")]
    pub salary_expectation: Option<String>,
    /// User-supplied additional recruiting/staffing agency company names, merged
    /// with the built-in const list when the cross-board clusterer flags a
    /// posting's `isAgency` (ADR-029 §i). Free text — clamped in
    /// [`set`](Self::set) / [`set_extra_agency_companies`](Self::set_extra_agency_companies)
    /// the same way the salary field is (per-entry byte cap + list-length cap),
    /// never trusted from the renderer's own (uncapped) zod `.optional()`.
    #[serde(
        skip_serializing_if = "Option::is_none",
        rename = "extraAgencyCompanies"
    )]
    pub extra_agency_companies: Option<Vec<String>>,
    /// Languages the user speaks (ISO 639-1, lowercase). Empty/absent = the
    /// required-language filter is off (#1682). Normalised in [`set`](Self::set)
    /// by `language_req::normalize_spoken`.
    #[serde(skip_serializing_if = "Option::is_none", rename = "speaksLanguages")]
    pub speaks_languages: Option<Vec<String>>,
}

mod clamp;
use clamp::{clamp_agency_list, clamp_bytes, MAX_SALARY_EXPECTATION_BYTES};
#[cfg(test)]
use clamp::{MAX_AGENCY_COMPANY_BYTES, MAX_EXTRA_AGENCY_COMPANIES};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct TechStackItem {
    pub name: String,
    pub category: String,
}

// ── JobPreferencesStore ─────────────────────────────────────────────────────────

pub struct JobPreferencesStore {
    conn: Mutex<Connection>,
}

impl JobPreferencesStore {
    const MIGRATIONS: &'static [Migration] = &[
        Migration {
            name: "create_job_preferences",
            up: |conn| {
                conn.execute_batch(
                    "CREATE TABLE IF NOT EXISTS job_preferences (
                    id INTEGER PRIMARY KEY CHECK (id = 1),
                    location TEXT,
                    remote TEXT,
                    seniority TEXT,
                    salary_min INTEGER,
                    salary_max INTEGER,
                    tech_stack TEXT
                );",
                )?;
                // Ensure the single settings row exists.
                conn.execute("INSERT OR IGNORE INTO job_preferences (id) VALUES (1)", [])?;
                Ok(())
            },
        },
        // Drop the dormant columns (remote, seniority, salary_min, salary_max) —
        // they were persisted but never written by any UI and only read by a dead
        // autopilot work-type seed. Use the SQLite-safe table-recreate (works on
        // every bundled SQLite regardless of `ALTER TABLE ... DROP COLUMN` support)
        // so location + tech_stack survive the column removal.
        Migration {
            name: "drop_unused_job_preferences_columns",
            up: |conn| {
                conn.execute_batch(
                    "CREATE TABLE job_preferences_new (
                        id INTEGER PRIMARY KEY CHECK (id = 1),
                        location TEXT,
                        tech_stack TEXT
                    );
                    INSERT INTO job_preferences_new (id, location, tech_stack)
                        SELECT id, location, tech_stack FROM job_preferences;
                    DROP TABLE IF EXISTS job_preferences;
                    ALTER TABLE job_preferences_new RENAME TO job_preferences;
                    INSERT OR IGNORE INTO job_preferences (id) VALUES (1);",
                )?;
                Ok(())
            },
        },
        // Add the country code captured alongside `location` from a geocode pick
        // (autopilot aggregator zero-jobs fix) — a plain `ADD COLUMN` is safe here
        // (unlike the DROP COLUMN above, every bundled SQLite supports it).
        Migration {
            name: "add_job_preferences_country_code",
            up: |conn| {
                conn.execute_batch("ALTER TABLE job_preferences ADD COLUMN country_code TEXT;")?;
                Ok(())
            },
        },
        // Backend-readable salary expectation (Task #30) — a plain `ADD COLUMN`,
        // same safe shape as the country-code migration above.
        Migration {
            name: "add_job_preferences_salary_expectation",
            up: |conn| {
                conn.execute_batch(
                    "ALTER TABLE job_preferences ADD COLUMN salary_expectation TEXT;",
                )?;
                Ok(())
            },
        },
        // Extra agency company names for cross-board dedup's agency flag
        // (ADR-029 §i) — stored as a JSON array in one TEXT column. Same safe
        // `ADD COLUMN` shape as the two migrations above.
        Migration {
            name: "add_job_preferences_extra_agency_companies",
            up: |conn| {
                conn.execute_batch(
                    "ALTER TABLE job_preferences ADD COLUMN extra_agency_companies TEXT;",
                )?;
                Ok(())
            },
        },
        // Backend-readable copy of the renderer's `semanticScoring` preference
        // (ADR-020 addendum: the headless Autopilot scheduler adopts semantic
        // scoring when the user has it on). Same safe `ADD COLUMN` shape as the
        // migrations above, and — per the repo's migration rule — APPENDED, never
        // inserted, because migrations are position-indexed.
        Migration {
            name: "add_job_preferences_semantic_scoring",
            up: |conn| {
                conn.execute_batch(
                    "ALTER TABLE job_preferences ADD COLUMN semantic_scoring INTEGER;",
                )?;
                Ok(())
            },
        },
        // Languages the user speaks, a JSON array in one TEXT column (#1682).
        Migration {
            name: "add_job_preferences_speaks_languages",
            up: |conn| {
                conn.execute_batch(
                    "ALTER TABLE job_preferences ADD COLUMN speaks_languages TEXT;",
                )?;
                Ok(())
            },
        },
    ];

    pub fn open(data_dir: &PathBuf) -> AppResult<Self> {
        std::fs::create_dir_all(data_dir)?;
        let path = data_dir.join("job_preferences.db");
        let mut conn = crate::db::open(&path)?;
        run_migrations(&mut conn, Self::MIGRATIONS)?;
        Ok(Self {
            conn: Mutex::new(conn),
        })
    }

    pub fn get(&self) -> JobPreferences {
        let conn = self.conn.lock();
        Self::read_row(&conn)
    }

    /// The row read behind [`get`](Self::get), taking the connection instead of
    /// the lock so [`update`](Self::update) can reuse it while already holding
    /// it (`parking_lot::Mutex` is NOT reentrant — calling `get()` from inside
    /// the critical section would deadlock).
    fn read_row(conn: &Connection) -> JobPreferences {
        conn.query_row(
            "SELECT location, tech_stack, country_code, salary_expectation, extra_agency_companies,
                    speaks_languages
             FROM job_preferences WHERE id = 1",
            [],
            |row| {
                let tech_stack_json: Option<String> = row.get(1)?;
                let tech_stack = tech_stack_json.and_then(|s| serde_json::from_str(&s).ok());
                let agency_json: Option<String> = row.get(4)?;
                let extra_agency_companies =
                    agency_json.and_then(|s| serde_json::from_str(&s).ok());
                Ok(JobPreferences {
                    location: row.get(0)?,
                    country_code: row.get(2)?,
                    tech_stack,
                    salary_expectation: row.get(3)?,
                    extra_agency_companies,
                    speaks_languages: row
                        .get::<_, Option<String>>(5)?
                        .and_then(|s| serde_json::from_str(&s).ok()),
                })
            },
        )
        .unwrap_or(JobPreferences {
            location: None,
            country_code: None,
            tech_stack: None,
            salary_expectation: None,
            extra_agency_companies: None,
            speaks_languages: None,
        })
    }

    /// Backend-readable copy of the renderer's `semanticScoring` preference
    /// (ADR-020 addendum). Deliberately NOT a [`JobPreferences`] field: the
    /// renderer owns the setting (Zustand → `localStorage`) and only ever
    /// WRITES it here, so putting it on the struct would add a wire field no
    /// reader wants and would drag it into `set`'s full-row `UPDATE` — the
    /// exact clobber foot-gun [`set_salary_expectation`](Self::set_salary_expectation)
    /// exists to avoid. It is likewise excluded from the `DataStore`
    /// export/import round-trip for the same reason: the value is a mirror, and
    /// the renderer's boot-time push re-establishes it on the next launch.
    ///
    /// Unset (NULL — every install before this column existed) reads `false`,
    /// matching the app-wide `semanticScoring: false` default and
    /// `match_resume`'s `semantic_enabled_bit`, so an un-synced install keeps
    /// today's zero-embed Autopilot behaviour.
    pub fn semantic_scoring(&self) -> bool {
        let conn = self.conn.lock();
        conn.query_row(
            "SELECT semantic_scoring FROM job_preferences WHERE id = 1",
            [],
            |row| row.get::<_, Option<i64>>(0),
        )
        .ok()
        .flatten()
        .is_some_and(|v| v != 0)
    }

    /// Update ONLY `semantic_scoring` — a single-column `UPDATE`, same
    /// structural discipline as [`set_salary_expectation`](Self::set_salary_expectation):
    /// the Settings toggle that calls this has no `location`/`tech_stack`/
    /// `country_code` on hand, so it must never be able to reach `set()`'s
    /// full-row write.
    pub fn set_semantic_scoring(&self, enabled: bool) -> AppResult<()> {
        let conn = self.conn.lock();
        conn.execute(
            "UPDATE job_preferences SET semantic_scoring = ?1 WHERE id = 1",
            params![i64::from(enabled)],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }

    /// The languages the user speaks; empty = required-language filter off.
    pub fn speaks_languages(&self) -> Vec<String> {
        self.get().speaks_languages.unwrap_or_default()
    }

    /// Reset all job preferences to empty (factory reset).
    pub fn clear(&self) -> AppResult<()> {
        let conn = self.conn.lock();
        conn.execute(
            "UPDATE job_preferences SET location = NULL, tech_stack = NULL, country_code = NULL, salary_expectation = NULL, extra_agency_companies = NULL, semantic_scoring = NULL, speaks_languages = NULL WHERE id = 1",
            [],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn set(&self, prefs: &JobPreferences) -> AppResult<()> {
        let conn = self.conn.lock();
        Self::write_row(&conn, prefs)
    }

    /// Read-merge-write of the settings row **under one lock acquisition** — the
    /// atomic form of `get()` … merge … `set()`, which is what
    /// `commands::job_preferences::set_job_preferences` needs now that a body
    /// merges over the stored row rather than replacing it. Done with two
    /// acquisitions, two concurrent partial updates both merge from the same
    /// snapshot and the later write erases the earlier one's field (the agent /
    /// MCP tier can drive several partial `job_preferences_set` calls at once,
    /// and each of them re-writes every column via [`set`](Self::set)'s
    /// full-row `UPDATE`).
    ///
    /// `merge` runs **while the connection mutex is held**, so it must be pure
    /// and cheap: it must not call back into this store (`parking_lot::Mutex`
    /// is not reentrant — that deadlocks), must not block, and must not be
    /// `.await`ed inside (the async command calls this synchronously). It gets
    /// the stored row and returns the row to write; returning `Err` writes
    /// NOTHING, so a refused body leaves every saved column intact.
    pub fn update(
        &self,
        merge: impl FnOnce(&JobPreferences) -> AppResult<JobPreferences>,
    ) -> AppResult<()> {
        let conn = self.conn.lock();
        let merged = merge(&Self::read_row(&conn))?;
        Self::write_row(&conn, &merged)
    }

    /// The full-row write behind [`set`](Self::set) — same lock-free shape (and
    /// same reason) as [`read_row`](Self::read_row), so [`update`](Self::update)
    /// can pair the two inside one critical section.
    fn write_row(conn: &Connection, prefs: &JobPreferences) -> AppResult<()> {
        let tech_stack_json = prefs
            .tech_stack
            .as_ref()
            .and_then(|ts| serde_json::to_string(ts).ok());
        // Untrusted free text (not a bounded enum) — clamp server-side rather
        // than trusting the renderer's own validation to be the only write path.
        let salary_expectation = prefs
            .salary_expectation
            .clone()
            .map(|s| clamp_bytes(s, MAX_SALARY_EXPECTATION_BYTES));
        let agency_json = clamp_agency_list(prefs.extra_agency_companies.clone())
            .and_then(|list| serde_json::to_string(&list).ok());

        // Empty = filter off. A non-empty list that normalises to nothing is a
        // caller bug: refuse it rather than silently switching the filter off.
        let speaks = prefs.speaks_languages.clone().filter(|l| !l.is_empty());
        let speaks = speaks.map(crate::language_req::normalize_spoken);
        if speaks.as_ref().is_some_and(Vec::is_empty) {
            return Err(AppError::Validation(
                "speaksLanguages has no valid ISO 639-1 codes".into(),
            ));
        }
        let speaks_json = speaks.and_then(|l| serde_json::to_string(&l).ok());

        conn.execute(
            "UPDATE job_preferences
             SET location = ?1, tech_stack = ?2, country_code = ?3, salary_expectation = ?4,
                 extra_agency_companies = ?5, speaks_languages = ?6
             WHERE id = 1",
            params![
                prefs.location,
                tech_stack_json,
                prefs.country_code,
                salary_expectation,
                agency_json,
                speaks_json
            ],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }

    /// Update ONLY `extra_agency_companies` — a single-column `UPDATE`, unlike
    /// [`set`](Self::set)'s full-row write, following the exact
    /// [`set_salary_expectation`](Self::set_salary_expectation) pattern (PR #695):
    /// a caller editing just the agency list (e.g. Settings) must never risk
    /// NULL-ing `location`/`tech_stack`/`country_code`/`salary_expectation` by
    /// spreading a stale/unloaded payload through `set()`. The list is clamped at
    /// this boundary (per-entry byte cap + list-length cap); an empty/all-blank
    /// list stores as SQL NULL.
    pub fn set_extra_agency_companies(&self, list: Option<Vec<String>>) -> AppResult<()> {
        let conn = self.conn.lock();
        let agency_json =
            clamp_agency_list(list).and_then(|list| serde_json::to_string(&list).ok());
        conn.execute(
            "UPDATE job_preferences SET extra_agency_companies = ?1 WHERE id = 1",
            params![agency_json],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }

    /// Update ONLY `salary_expectation` — a single-column `UPDATE`, unlike
    /// [`set`](Self::set)'s full-row write. Review fix (PR #695): a caller that
    /// only has the salary value on hand (not a freshly-read `location`/
    /// `tech_stack`/`country_code`) must never be forced to guess those other
    /// columns — `set()`'s full-row semantics silently NULL any field absent
    /// from its payload, which nulled out the user's saved location/tech stack
    /// whenever `ApplicantDetailsSection` fired before its `useJobPreferences`
    /// query had loaded. This method structurally cannot touch the other three
    /// columns, so that class of bug can never recur here regardless of any
    /// caller's cache/query state.
    pub fn set_salary_expectation(&self, salary_expectation: Option<String>) -> AppResult<()> {
        let conn = self.conn.lock();
        let clamped = salary_expectation.map(|s| clamp_bytes(s, MAX_SALARY_EXPECTATION_BYTES));
        conn.execute(
            "UPDATE job_preferences SET salary_expectation = ?1 WHERE id = 1",
            params![clamped],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    }
}

impl DataStore for JobPreferencesStore {
    fn key(&self) -> &'static str {
        "jobPreferences"
    }

    fn export(&self) -> serde_json::Value {
        serde_json::to_value(self.get()).unwrap_or_else(|_| serde_json::json!({}))
    }

    fn import(&self, data: &serde_json::Value) -> AppResult<usize> {
        // Single settings row; treat null/missing as "nothing to restore".
        if data.is_null() {
            return Ok(0);
        }
        let prefs: JobPreferences =
            serde_json::from_value(data.clone()).map_err(|e| e.to_string())?;
        self.set(&prefs)?;
        Ok(1)
    }
}

mod sync_section;

#[cfg(test)]
mod tests;
