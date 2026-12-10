//! The per-board sign-in profile: preference seeding, cookie scoping and the
//! wipe. The profile may hold a full Google session (and anything the browser
//! offers to save), so it only exists while a sign-in is in progress.

use std::path::Path;
use std::time::Duration;

use serde_json::{json, Value};

use super::StoredCookie;
use crate::platform::fs::write_atomic;

/// Preferences the sign-in profile needs, as `(path, value)`.
fn prefs() -> [(&'static [&'static str], Value); 5] {
    [
        // Keep session-only cookies until the headless read-back.
        (&["session", "restore_on_startup"], json!(1)),
        // Never offer to save passwords, addresses or cards into the app's profile.
        (&["credentials_enable_service"], json!(false)),
        (&["profile", "password_manager_enabled"], json!(false)),
        (&["autofill", "profile_enabled"], json!(false)),
        (&["autofill", "credit_card_enabled"], json!(false)),
    ]
}

/// Merge the required preferences into a Preferences document. `None` when it
/// already has them all, or when the existing text is not a JSON object.
pub(crate) fn with_prefs(existing: Option<&str>) -> Option<String> {
    let mut root: Value = match existing {
        Some(s) => serde_json::from_str(s).ok()?,
        None => json!({}),
    };
    let mut changed = false;
    for (path, value) in prefs() {
        let (leaf, parents) = path.split_last()?;
        let mut node = root.as_object_mut()?;
        for key in parents {
            node = node
                .entry(*key)
                .or_insert_with(|| json!({}))
                .as_object_mut()?;
        }
        if node.get(*leaf) != Some(&value) {
            node.insert((*leaf).to_string(), value);
            changed = true;
        }
    }
    if changed {
        serde_json::to_string(&root).ok()
    } else {
        None
    }
}

/// Best-effort. A missing file is seeded; an unreadable one is left alone
/// (never overwrite what we could not read).
pub(crate) fn seed_prefs(profile: &Path) {
    let path = profile.join("Default").join("Preferences");
    let existing = match std::fs::read_to_string(&path) {
        Ok(s) => Some(s),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => None,
        Err(_) => return,
    };
    if let Some(updated) = with_prefs(existing.as_deref()) {
        if let Some(dir) = path.parent() {
            let _ = std::fs::create_dir_all(dir);
        }
        let _ = write_atomic(&path, updated.as_bytes());
    }
}

/// Keep only cookies of the board's own domains (the profile also holds e.g.
/// Google's cookies after a Google sign-in; those never leave it).
pub(crate) fn scope_cookies(domains: &[&str], cookies: Vec<StoredCookie>) -> Vec<StoredCookie> {
    cookies
        .into_iter()
        .filter(|c| {
            let d = c.domain.trim_start_matches('.');
            domains
                .iter()
                .any(|site| d == *site || d.ends_with(&format!(".{site}")))
        })
        .collect()
}

/// Delete the profile now (a still-exiting browser may hold files; best-effort).
pub(crate) fn remove_profile_now(profile: &Path) {
    let _ = std::fs::remove_dir_all(profile);
}

/// Removes the profile when dropped, so it goes even when the sign-in future is
/// cancelled (app quit mid-sign-in).
pub(crate) struct ProfileGuard(pub(crate) std::path::PathBuf);

impl Drop for ProfileGuard {
    fn drop(&mut self) {
        remove_profile_now(&self.0);
    }
}

/// Make sure no earlier profile (and the Google session it may hold) is reused.
/// False when a leftover could not be deleted: the caller must not launch.
pub(crate) fn clear_for_launch(profile: &Path) -> bool {
    match std::fs::remove_dir_all(profile) {
        Ok(()) => true,
        Err(e) => e.kind() == std::io::ErrorKind::NotFound,
    }
}

/// Delete leftover sign-in profiles from a previous run (quit or crash
/// mid-sign-in). Only directories named after a configured board are touched.
pub fn sweep_profiles(app_data_dir: &Path) {
    let Ok(entries) = std::fs::read_dir(app_data_dir.join("browser-state")) else {
        return;
    };
    for entry in entries.flatten() {
        let name = entry.file_name();
        if name.to_str().and_then(super::get_config).is_some() {
            remove_profile_now(&entry.path().join("profile"));
        }
    }
}

/// Delete the profile, retrying while the browser releases its files.
pub(crate) async fn remove_profile(profile: &Path) {
    for _ in 0..4 {
        if !profile.exists() || std::fs::remove_dir_all(profile).is_ok() {
            return;
        }
        tokio::time::sleep(Duration::from_millis(400)).await;
    }
    log::warn!("[board_login] could not fully remove the sign-in profile");
}

#[cfg(test)]
mod tests;
