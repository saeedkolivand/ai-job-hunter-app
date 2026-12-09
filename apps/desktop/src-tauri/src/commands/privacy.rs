use parking_lot::Mutex;
use serde_json::{json, Value};
use tauri::{App, AppHandle, Manager};

use crate::data_store::Resettable;
use crate::error::AppResult;
use crate::observability::sanitize_reason;
use crate::postings::{InteractionStore, PostingsCache};

// ── Full-reset registry ───────────────────────────────────────────────────────
//
// Each managed persistent store implements `Resettable` (clearing its own
// contents), and is registered into the `ResetRegistry` at its `.manage()` site
// via `manage_resettable`. `privacy_reset_app` then iterates the registry — so a
// new store is wiped on factory reset just by being managed through the helper,
// with no edit to the reset command and no hand-maintained clear list.

/// A type-erased factory-reset action: resolve a store from app state and wipe it.
type ResetAction = Box<dyn Fn(&AppHandle) -> AppResult<()> + Send + Sync>;

/// The factory-reset labels every persistent user-data store is registered under
/// via `manage_resettable` in `shell/state.rs`. SINGLE source of truth: `shell/setup.rs`
/// debug-asserts the live registry matches this (catching a forgotten
/// `manage_resettable`) and the completeness test pins it. Bridge/notification
/// stores register through their own `manage` helpers and are NOT in this list.
pub const MANAGE_RESETTABLE_LABELS: &[&str] = &[
    "autopilots",
    "credentials",
    "documents",
    "ai_generations",
    "applications",
    "job_preferences",
    "contact_profile",
    "portable_prefs",
    "ai_provider_config",
    "referrals",
    "achievement_facts",
    "job_tracker",
    "postings",
    "interactions",
    "spend",
    "email_watch",
    "sync_state",
    "cache",
    "dedup_tombstones",
    "discovered_companies",
    "company_contacts",
    "pipeline_runs",
    "posting_history",
    "board_health",
];

/// Registry of factory-reset actions, populated as stores are managed and
/// iterated by [`privacy_reset_app`]. Holds type-erased closures that resolve
/// each store from Tauri state and call its [`Resettable::reset`].
#[derive(Default)]
pub struct ResetRegistry {
    actions: Vec<(&'static str, ResetAction)>,
}

impl ResetRegistry {
    /// Register a managed store type `T` (a `Resettable` wrapper, e.g.
    /// `Mutex<PostingsCache>`). At reset time the store is resolved from state and
    /// wiped; if it was never managed (a store that failed to open), it's skipped.
    pub fn register<T: Resettable + Send + Sync + 'static>(&mut self, label: &'static str) {
        self.actions.push((
            label,
            Box::new(|app: &AppHandle| app.try_state::<T>().map_or(Ok(()), |state| state.reset())),
        ));
    }

    /// Wipe every registered store, never stopping early. Returns the labels of
    /// the stores that FAILED to clear (empty when everything was wiped).
    pub fn reset_all(&self, app: &AppHandle) -> Vec<&'static str> {
        failed_labels(
            self.actions
                .iter()
                .map(|(label, action)| (*label, action(app))),
        )
    }

    /// Labels of all registered stores, in registration order.
    pub fn labels(&self) -> Vec<&'static str> {
        self.actions.iter().map(|(label, _)| *label).collect()
    }
}

/// Collect the labels whose reset failed, logging each. The iterator is driven
/// to the end, so one failing store never prevents the rest from resetting.
fn failed_labels(
    results: impl IntoIterator<Item = (&'static str, AppResult<()>)>,
) -> Vec<&'static str> {
    results
        .into_iter()
        .filter_map(|(label, res)| match res {
            Ok(()) => None,
            Err(e) => {
                log::warn!("[reset] store '{label}' not cleared: {}", e.code());
                Some(label)
            }
        })
        .collect()
}

/// Build the `privacy_reset_app` result from what could not be cleared.
fn reset_result(failed_stores: &[&'static str], browser_state_cleared: bool) -> Value {
    if !failed_stores.is_empty() {
        let mut v = json!({
            "success": false,
            "error": "some data could not be cleared",
            "failedStores": failed_stores,
        });
        if !browser_state_cleared {
            v["browserStateRetained"] = json!(true);
        }
        v
    } else if !browser_state_cleared {
        // Partial reset: stores were wiped, but the on-disk Chromium board-login
        // profiles could not be removed (commonly a Windows file lock). Reporting
        // `success: true` would claim sessions were cleared while logins remain.
        json!({
            "success": false,
            "error": "board login sessions could not be fully cleared",
            "browserStateRetained": true,
        })
    } else {
        json!({ "success": true })
    }
}

/// Manage a persistent store **and** register its factory-reset wipe in one call,
/// so the `.manage()` site is the single place a store is wired for full-reset
/// coverage. Use this (not bare `app.manage`) for every persistent user-data
/// store; ephemeral/non-user state (updater, scraper engine) stays plain `manage`.
pub fn manage_resettable<T: Resettable + Send + Sync + 'static>(
    app: &App,
    registry: &mut ResetRegistry,
    label: &'static str,
    store: T,
) {
    app.manage(store);
    registry.register::<T>(label);
}

#[tauri::command]
pub fn privacy_clear_data(app: AppHandle) -> Value {
    let data_dir = app
        .path()
        .app_data_dir()
        .unwrap_or_else(|_| std::path::PathBuf::from("."));
    for board_id in &["linkedin", "indeed", "xing", "glassdoor"] {
        crate::scraping::board_login::disconnect(&data_dir, board_id);
    }
    app.state::<Mutex<PostingsCache>>().lock().clear_all();
    app.state::<Mutex<InteractionStore>>().lock().clear_all();
    json!({ "success": true })
}

#[tauri::command]
pub fn privacy_clear_interactions(app: AppHandle) -> Value {
    app.state::<Mutex<InteractionStore>>().lock().clear_all();
    json!({ "success": true })
}

/// Read the crash-reporting consent state.
///
/// Falls back to the app-data dir the same way the rest of this module does; an
/// unresolvable dir yields the default, which does not transmit.
#[tauri::command]
pub fn privacy_get_crash_reporting() -> crate::crash_reporting::Settings {
    crate::crash_reporting::load()
}

/// Persist the crash-reporting consent state and apply the "off" half of it
/// immediately.
///
/// Turning reporting off unbinds the Sentry client from the current hub, so no
/// further events or breadcrumbs are captured for the rest of this session —
/// waiting for a restart would keep reporting someone who has just said no.
/// Turning it back ON only takes effect at next launch: the client (and the
/// minidump supervisor it forks) is constructed before the WebView exists and
/// cannot be recreated mid-session.
#[tauri::command]
pub fn privacy_set_crash_reporting(
    settings: crate::crash_reporting::Settings,
) -> crate::crash_reporting::Settings {
    crate::crash_reporting::save(settings);
    if !settings.transmits() {
        crate::crash_reporting::disable_current();
    }
    settings
}

/// Sign out of all connected job boards (sessions only, data is preserved).
#[tauri::command]
pub fn privacy_sign_out_all(app: AppHandle) -> Value {
    let data_dir = app
        .path()
        .app_data_dir()
        .unwrap_or_else(|_| std::path::PathBuf::from("."));
    for board_id in &["linkedin", "indeed", "xing", "glassdoor"] {
        crate::scraping::board_login::disconnect(&data_dir, board_id);
    }
    json!({ "success": true })
}

/// Full factory reset: sign out all boards and wipe every persistent store.
/// The frontend is responsible for resetting persisted preferences (localStorage).
#[tauri::command]
pub fn privacy_reset_app(app: AppHandle) -> Value {
    // Wait out an in-flight pre-update backup, and keep a new one from writing
    // into the folder this reset empties, until the reset is done.
    let _backup_gate = crate::updater::pre_update_backup::exclusive();
    // Bail rather than fall back to the CWD (".") here: `data_dir` backs the
    // destructive `remove_dir_all(data_dir.join("browser-state"))` below, so a
    // CWD-relative fallback would wipe the wrong target. Refuse the reset if the
    // OS can't resolve the app data dir.
    let data_dir = match app.path().app_data_dir() {
        Ok(dir) => dir,
        Err(e) => {
            log::error!(
                "[privacy] factory reset aborted: could not resolve app data dir: {}",
                sanitize_reason(&e.to_string())
            );
            return json!({ "success": false, "error": "could not resolve app data directory" });
        }
    };

    // Sign out all board sessions
    for board_id in &["linkedin", "indeed", "xing", "glassdoor"] {
        crate::scraping::board_login::disconnect(&data_dir, board_id);
    }

    // Crash-reporting consent is a plain file rather than a `Resettable` store
    // (it is read before Tauri exists — see `crash_reporting`), so the registry
    // sweep below cannot reach it. Removing it here restores the fresh-install
    // state: enabled, but not yet consented, so the setup wizard asks again
    // before anything is transmitted. Same direct-removal shape as the
    // `browser-state` wipe further down.
    //
    // `clear()` alone would only take effect at NEXT launch, and a factory reset
    // does not restart the process — the renderer just clears its caches. Without
    // the unbind, a user who had consented would keep transmitting for the rest
    // of the session immediately after performing what reads as a full privacy
    // wipe. Mirrors the opt-out path in `privacy_set_crash_reporting`.
    crate::crash_reporting::clear();
    crate::crash_reporting::disable_current();

    // Wipe every persistent store registered via `manage_resettable` in
    // `shell/state.rs` — résumé/doc/generation stores, secrets, caches, and the
    // job log. Registry-driven, so adding a store needs registration only; this
    // command never changes. (Stores that failed to open are skipped.)
    let registry = app.state::<ResetRegistry>();
    let mut failed_stores = registry.reset_all(&app);
    log::info!(
        "[privacy] factory reset: {} stores registered, failed: {failed_stores:?}",
        registry.labels().len()
    );

    // The bridge's own `Resettable` (registered by `extension_bridge::manage`,
    // deliberately outside `MANAGE_RESETTABLE_LABELS`) just rotated the pairing
    // token, which REVOKES every paired browser and zeroes the live-connection
    // count. That happens inside a sync `&self` hook with no `AppHandle`, so the
    // renderer is notified from here — otherwise the Settings pill would keep
    // claiming "connected" until its 30s poll.
    crate::events::emit_event(
        &app,
        crate::events::EXTENSION_BRIDGE_CHANGED,
        json!({ "connected": false }),
    );

    // Delete the persisted Chromium board-login profiles wholesale: the
    // `browser-state/<board_id>/{profile,cookies.json,auth-status.json}` tree
    // (see `scraping::board_login`). The `disconnect` loop above only flips the
    // status flag (it deliberately leaves the profile in place while Chromium may
    // hold file locks mid-session), so a factory reset would otherwise leave
    // authenticated board sessions on disk — a privacy gap (ADR 0005). Best-effort:
    // remove_dir_all can fail if a browser still holds a lock (common on Windows);
    // log and continue rather than failing the reset. Skip when absent so a fresh
    // install (no logins yet) doesn't log a spurious warning.
    let browser_state = data_dir.join("browser-state");
    let mut browser_state_cleared = true;
    if browser_state.exists() {
        if let Err(e) = std::fs::remove_dir_all(&browser_state) {
            log::warn!(
                "[privacy] factory reset could not remove browser-state (may be locked): {}",
                sanitize_reason(&e.to_string())
            );
            browser_state_cleared = false;
        }
    }

    // Pre-update backups are full copies of the user's data (#1602).
    if let Err(e) = crate::updater::pre_update_backup::clear_pre_update_backups(&data_dir) {
        log::warn!(
            "[privacy] factory reset could not remove pre-update backups: {}",
            sanitize_reason(&e.to_string())
        );
        failed_stores.push("pre_update_backups");
    }

    reset_result(&failed_stores, browser_state_cleared)
}

mod stores;

#[cfg(test)]
mod tests;

#[cfg(test)]
mod result_tests;
