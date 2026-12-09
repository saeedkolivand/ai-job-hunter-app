//! Sign-in flow: the user's own Chrome/Edge runs as a plain process (no CDP, no
//! automation flags — Google refuses OAuth in automation-controlled browsers),
//! then the same profile is re-opened headless to read the session back.

use std::ffi::OsString;
use std::future::Future;

use anyhow::{anyhow, Result};
use chromiumoxide::browser::{Browser, BrowserConfig};
use futures::StreamExt;
use serde_json::{json, Value};

use crate::observability::sanitize_reason;
use crate::platform::BrowserLaunch;

use super::*;

/// How long the headless read-back waits for the login URL to redirect away.
const LANDING_WAIT: Duration = Duration::from_secs(10);
/// Chrome releases the profile lock a moment after the process exits.
const PROFILE_RELEASE_DELAY: Duration = Duration::from_millis(800);

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum WindowEnd {
    Closed,
    TimedOut,
}

/// What the headless pass saw in the profile.
pub(crate) struct Readback {
    pub cookies: Vec<StoredCookie>,
    /// Where the board's login URL ended up (only for boards without a cookie predicate).
    pub landed_url: Option<String>,
}

/// Open the board's sign-in window and wait for the user to close it.
///
/// Returns true when the profile then holds a signed-in session. Cookies are
/// exported to `cookies.json` and `auth-status.json` updated. A window left
/// open past `LOGIN_TIMEOUT` is closed and counts as not connected.
pub async fn open_login<F>(app_data_dir: &Path, board_id: &str, on_status: F) -> Result<bool>
where
    F: Fn(&str) + Send + Sync,
{
    let config =
        get_config(board_id).ok_or_else(|| anyhow!("No login config for board: {board_id}"))?;
    let launch = crate::platform::detect_system_chrome().ok_or_else(|| {
        anyhow!(
            "Chrome or Edge is required to sign in to {}",
            config.display_name
        )
    })?;

    let profile = profile_dir(app_data_dir, board_id);
    std::fs::create_dir_all(&profile)?;
    seed_session_restore(&profile);

    on_status(&format!(
        "Sign in to {} in the window that opened, then close it",
        config.display_name
    ));
    let end = run_window(&launch, &profile, config.login_url).await?;
    if end == WindowEnd::Closed {
        on_status("Checking your sign-in…");
    }

    let cookies = settle(config, end, || read_back(&launch, &profile, config)).await?;
    let connected = cookies.is_some();
    if let Some(cookies) = cookies {
        if let Err(e) = write_cookies(app_data_dir, board_id, &cookies) {
            log::warn!(
                "[board_login] failed to export cookies for {board_id}: {}",
                sanitize_reason(&e.to_string())
            );
        }
    } else {
        on_status("Sign-in cancelled or not completed");
    }
    write_auth_status(app_data_dir, board_id, connected);
    Ok(connected)
}

/// The "window closed → read back → decide" step with the read-back injected.
/// `Some(cookies)` means connected.
pub(crate) async fn settle<F, Fut>(
    config: &BoardLoginConfig,
    end: WindowEnd,
    read: F,
) -> Result<Option<Vec<StoredCookie>>>
where
    F: FnOnce() -> Fut,
    Fut: Future<Output = Result<Readback>>,
{
    if end == WindowEnd::TimedOut {
        return Ok(None);
    }
    let rb = read().await?;
    Ok(is_connected(config, &rb).then_some(rb.cookies))
}

pub(crate) fn is_connected(config: &BoardLoginConfig, rb: &Readback) -> bool {
    if let Some(predicate) = config.is_authed_cookies {
        return predicate(&rb.cookies);
    }
    let Some(url) = rb.landed_url.as_deref() else {
        return false;
    };
    let url_ok = match config.is_authed_url {
        Some(f) => f(url),
        None => default_is_authed_url(url),
    };
    url_ok && !url.starts_with(config.login_url) && !rb.cookies.is_empty()
}

/// Program + args for the plain sign-in window. Deliberately no remote-debugging,
/// headless or automation switches. Flatpak browsers get the profile mounted.
pub(crate) fn window_command(
    launch: &BrowserLaunch,
    profile: &Path,
    url: &str,
) -> (OsString, Vec<OsString>) {
    let chrome_args: Vec<OsString> = vec![
        format!("--user-data-dir={}", profile.display()).into(),
        "--no-first-run".into(),
        "--no-default-browser-check".into(),
        // Keep the process tied to the window so closing it ends the wait.
        "--disable-background-mode".into(),
        url.into(),
    ];
    match launch {
        BrowserLaunch::NativePath(p) => (p.clone().into_os_string(), chrome_args),
        BrowserLaunch::FlatpakApp(id) => {
            let mut args: Vec<OsString> = vec![
                "run".into(),
                format!("--filesystem={}", profile.display()).into(),
                id.into(),
            ];
            args.extend(chrome_args);
            ("flatpak".into(), args)
        }
    }
}

async fn run_window(launch: &BrowserLaunch, profile: &Path, url: &str) -> Result<WindowEnd> {
    let (program, args) = window_command(launch, profile, url);
    // kill_on_drop: if the command future is dropped (app exit) the window goes too.
    let mut child = tokio::process::Command::new(program)
        .args(args)
        .kill_on_drop(true)
        .spawn()
        .map_err(|e| anyhow!("Could not open the browser: {e}"))?;
    match tokio::time::timeout(LOGIN_TIMEOUT, child.wait()).await {
        Ok(status) => {
            status?;
            Ok(WindowEnd::Closed)
        }
        Err(_) => {
            let _ = child.kill().await;
            Ok(WindowEnd::TimedOut)
        }
    }
}

/// Make Chrome persist session cookies when the window closes ("continue where
/// you left off"), so a board that sets a session-only auth cookie survives
/// until the headless read-back. Best-effort.
fn seed_session_restore(profile: &Path) {
    let path = profile.join("Default").join("Preferences");
    let existing = std::fs::read_to_string(&path).ok();
    if let Some(updated) = with_session_restore(existing.as_deref()) {
        if let Some(dir) = path.parent() {
            let _ = std::fs::create_dir_all(dir);
        }
        let _ = std::fs::write(&path, updated);
    }
}

/// Merge `session.restore_on_startup = 1` into a Preferences document.
/// `None` when already set or the existing file is not a JSON object.
pub(crate) fn with_session_restore(existing: Option<&str>) -> Option<String> {
    let mut root: Value = match existing {
        Some(s) => serde_json::from_str(s).ok()?,
        None => json!({}),
    };
    let obj = root.as_object_mut()?;
    let session = obj.entry("session").or_insert_with(|| json!({}));
    let session = session.as_object_mut()?;
    if session.get("restore_on_startup") == Some(&json!(1)) {
        return None;
    }
    session.insert("restore_on_startup".into(), json!(1));
    serde_json::to_string(&root).ok()
}

/// Keep only cookies that belong to the board's own site (the profile also
/// holds e.g. Google's cookies after a Google sign-in; those never leave it).
pub(crate) fn scope_cookies(login_url: &str, cookies: Vec<StoredCookie>) -> Vec<StoredCookie> {
    let host = login_url
        .split("//")
        .nth(1)
        .and_then(|r| r.split('/').next())
        .unwrap_or_default();
    let labels: Vec<&str> = host.split('.').collect();
    let site = labels[labels.len().saturating_sub(2)..].join(".");
    cookies
        .into_iter()
        .filter(|c| {
            let d = c.domain.trim_start_matches('.');
            d == site || d.ends_with(&format!(".{site}"))
        })
        .collect()
}

/// Re-open the profile headless (no window, never shown to Google) and read the
/// session back over CDP.
async fn read_back(
    launch: &BrowserLaunch,
    profile: &Path,
    config: &BoardLoginConfig,
) -> Result<Readback> {
    tokio::time::sleep(PROFILE_RELEASE_DELAY).await;
    let mut builder = BrowserConfig::builder()
        .arg(format!("--user-data-dir={}", profile.display()))
        .arg("--no-first-run")
        .arg("--no-default-browser-check");
    if let Some(path) = launch.to_executable_path() {
        builder = builder.chrome_executable(path);
    }
    let cfg = builder
        .build()
        .map_err(|e| anyhow!("BrowserConfig build failed: {e}"))?;
    let (mut browser, mut handler) = Browser::launch(cfg).await?;
    tokio::spawn(async move { while handler.next().await.is_some() {} });

    let landed_url = if config.is_authed_cookies.is_none() {
        let page = browser.new_page(config.login_url).await?;
        let start = std::time::Instant::now();
        let mut url = None;
        while start.elapsed() < LANDING_WAIT {
            url = page.url().await.ok().flatten();
            if url
                .as_deref()
                .is_some_and(|u| !u.starts_with(config.login_url))
            {
                break;
            }
            tokio::time::sleep(Duration::from_millis(300)).await;
        }
        url
    } else {
        None
    };

    let cookies = browser
        .get_cookies()
        .await
        .map_err(|e| anyhow!("get_cookies failed: {e}"))?;
    let _ = tokio::time::timeout(Duration::from_secs(5), browser.close()).await;
    let cookies = cookies.iter().map(stored_from_cdp).collect();
    Ok(Readback {
        cookies: scope_cookies(config.login_url, cookies),
        landed_url,
    })
}

#[cfg(test)]
mod tests;
