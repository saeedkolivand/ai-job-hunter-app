//! Headless read-back of the sign-in profile over CDP. Google never sees this
//! session; only the visible sign-in window must be plain.

use std::future::Future;
use std::path::{Path, PathBuf};
use std::time::Duration;

use anyhow::{anyhow, Result};
use chromiumoxide::browser::{Browser, BrowserConfig};
use futures::StreamExt;

use super::profile::scope_cookies;
use super::{stored_from_cdp, BoardLoginConfig, StoredCookie};

/// The browser releases the profile lock a moment after its process exits.
const PROFILE_RELEASE_DELAY: Duration = Duration::from_millis(800);
const ATTEMPTS: u32 = 3;
const BACKOFF: Duration = Duration::from_millis(600);

/// Args for the read-back browser. chromiumoxide's defaults are disabled: they
/// add `--password-store=basic` and `--use-mock-keychain`, which would make the
/// profile's cookies (encrypted by the window with the real OS key) unreadable
/// on macOS/Linux, and `--enable-automation`.
pub(crate) fn readback_args(profile: &Path) -> Vec<String> {
    vec![
        format!("--user-data-dir={}", profile.display()),
        "--no-first-run".into(),
        "--no-default-browser-check".into(),
        "--disable-sync".into(),
    ]
}

pub(crate) fn readback_config(exe: PathBuf, profile: &Path) -> Result<BrowserConfig> {
    BrowserConfig::builder()
        .disable_default_args()
        .args(readback_args(profile))
        .chrome_executable(exe)
        .build()
        .map_err(|e| anyhow!("BrowserConfig build failed: {e}"))
}

/// Run `f` up to `attempts` times, sleeping `base * attempt` between failures.
pub(crate) async fn retry<T, F, Fut>(attempts: u32, base: Duration, mut f: F) -> Result<T>
where
    F: FnMut() -> Fut,
    Fut: Future<Output = Result<T>>,
{
    let mut last = anyhow!("no attempts made");
    for attempt in 1..=attempts {
        match f().await {
            Ok(v) => return Ok(v),
            Err(e) => last = e,
        }
        if attempt < attempts {
            tokio::time::sleep(base * attempt).await;
        }
    }
    Err(last)
}

async fn attempt(exe: &Path, profile: &Path) -> Result<Vec<StoredCookie>> {
    let (mut browser, mut handler) =
        Browser::launch(readback_config(exe.to_path_buf(), profile)?).await?;
    tokio::spawn(async move { while handler.next().await.is_some() {} });
    let cookies = browser
        .get_cookies()
        .await
        .map_err(|e| anyhow!("get_cookies failed: {e}"));
    let _ = tokio::time::timeout(Duration::from_secs(5), browser.close()).await;
    Ok(cookies?.iter().map(stored_from_cdp).collect())
}

/// Read the board's cookies out of the profile. No page is opened, so the
/// loopback debug port is up for as short a time as possible.
pub(crate) async fn read_back(
    exe: &Path,
    profile: &Path,
    config: &BoardLoginConfig,
) -> Result<Vec<StoredCookie>> {
    tokio::time::sleep(PROFILE_RELEASE_DELAY).await;
    let all = retry(ATTEMPTS, BACKOFF, || attempt(exe, profile)).await?;
    Ok(scope_cookies(config.cookie_domains, all))
}

#[cfg(test)]
mod tests;
