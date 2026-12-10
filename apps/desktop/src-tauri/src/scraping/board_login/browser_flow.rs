//! Sign-in flow: the user's own Chrome/Edge runs as a plain process (no CDP, no
//! automation flags — Google refuses OAuth in automation-controlled browsers),
//! then the same profile is re-opened headless to read the session back and the
//! board's auth predicate decides. The profile is wiped in every outcome.

use std::future::Future;
use std::sync::Arc;

use tokio::sync::Notify;

use crate::observability::sanitize_reason;
use crate::platform::BrowserLaunch;

use super::profile::{clear_for_launch, remove_profile, seed_prefs, ProfileGuard};
use super::readback::read_back;
use super::window::{drive_window, ChildWindow, WindowEnd};
use super::*;

/// Grace for a browser to quit after being asked to, before it is killed.
const CLOSE_GRACE: Duration = Duration::from_secs(8);

/// Why a sign-in could not run. `code()` is what the renderer maps to its own
/// copy; the cause (which may hold paths) is only logged.
#[derive(Debug, Clone, Copy, PartialEq, Eq, thiserror::Error)]
pub enum LoginError {
    #[error("unknown board")]
    UnknownBoard,
    #[error("a sign-in window is already open")]
    AlreadyOpen,
    #[error("no supported browser found")]
    NoBrowser,
    #[error("flatpak browsers are not supported for sign-in")]
    FlatpakUnsupported,
    #[error("could not open the browser")]
    Launch,
    #[error("an earlier sign-in profile could not be removed")]
    ProfileLocked,
    #[error("could not check the sign-in")]
    ReadBack,
}

impl LoginError {
    pub fn code(&self) -> &'static str {
        match self {
            Self::UnknownBoard => "unknownBoard",
            Self::AlreadyOpen => "alreadyOpen",
            Self::NoBrowser => "noBrowser",
            Self::FlatpakUnsupported => "flatpakUnsupported",
            Self::Launch => "launch",
            Self::ProfileLocked => "profileLocked",
            Self::ReadBack => "readBack",
        }
    }
}

/// What the read-back profile says about the board.
#[derive(Debug)]
pub(crate) enum Outcome {
    Connected(Vec<StoredCookie>),
    NotConnected,
    /// No auth marker is known for this board and the user did not confirm.
    Unknown,
}

/// A board with an auth-cookie predicate is decided by its cookies alone,
/// however the window ended. A board without one is confirmed only by the
/// user's explicit "Done" plus at least one in-scope cookie; closing the window
/// or timing out never confirms it.
pub(crate) fn decide(
    config: &BoardLoginConfig,
    end: WindowEnd,
    cookies: Vec<StoredCookie>,
) -> Outcome {
    match config.is_authed_cookies {
        Some(is_authed) if is_authed(&cookies) => Outcome::Connected(cookies),
        Some(_) => Outcome::NotConnected,
        None if end == WindowEnd::Finished && !cookies.is_empty() => Outcome::Connected(cookies),
        None => Outcome::Unknown,
    }
}

/// Window, then read-back, then decision, with both effects injected. The
/// read-back runs whatever ended the window (closed, Done, or timed out).
pub(crate) async fn settle<W, WF, R, RF>(
    config: &BoardLoginConfig,
    window: W,
    read: R,
) -> Result<Outcome, LoginError>
where
    W: FnOnce() -> WF,
    WF: Future<Output = Result<WindowEnd, LoginError>>,
    R: FnOnce() -> RF,
    RF: Future<Output = Result<Vec<StoredCookie>, LoginError>>,
{
    let end = window().await?;
    Ok(decide(config, end, read().await?))
}

/// Open the board's sign-in window, wait for the user to finish, and read the
/// session back. Returns true when the board is now connected; cookies and
/// `auth-status.json` are written only then (a failed attempt never disturbs an
/// existing session). A window left open past `LOGIN_TIMEOUT` is closed and
/// read back like any other.
pub async fn open_login<F>(
    app_data_dir: &Path,
    board_id: &str,
    on_status: F,
) -> Result<bool, LoginError>
where
    F: Fn(&str) + Send + Sync,
{
    let config = get_config(board_id).ok_or(LoginError::UnknownBoard)?;
    let exe = match crate::platform::detect_system_chrome() {
        Some(BrowserLaunch::NativePath(p)) => p,
        // The profile is read back with a native binary; a flatpak sandbox
        // can't be paired with it reliably.
        Some(BrowserLaunch::FlatpakApp(_)) => return Err(LoginError::FlatpakUnsupported),
        None => return Err(LoginError::NoBrowser),
    };
    on_status("Waiting for you to sign in");
    let (win_exe, win_profile) = (exe.clone(), profile_dir(app_data_dir, board_id));
    login_with(
        app_data_dir,
        config,
        |done| async move {
            let mut win =
                ChildWindow::spawn(&win_exe, &win_profile, config.login_url).map_err(|e| {
                    log::warn!("[board_login] launch: {}", sanitize_reason(&e.to_string()));
                    LoginError::Launch
                })?;
            drive_window(&mut win, &done, LOGIN_TIMEOUT, CLOSE_GRACE)
                .await
                .map_err(|e| {
                    log::warn!("[board_login] wait: {}", sanitize_reason(&e.to_string()));
                    LoginError::Launch
                })
        },
        || async {
            on_status("Checking your sign-in");
            read_back(&exe, &profile_dir(app_data_dir, board_id), config)
                .await
                .map_err(|e| {
                    log::warn!(
                        "[board_login] read-back: {}",
                        sanitize_reason(&e.to_string())
                    );
                    LoginError::ReadBack
                })
        },
    )
    .await
}

/// Everything around the two browser effects: the in-flight slot, a fresh
/// profile that is wiped in EVERY outcome (including cancellation), and the
/// persisted result, written only on a confirmed connect.
pub(crate) async fn login_with<W, WF, R, RF>(
    app_data_dir: &Path,
    config: &BoardLoginConfig,
    window: W,
    read: R,
) -> Result<bool, LoginError>
where
    W: FnOnce(Arc<Notify>) -> WF,
    WF: Future<Output = Result<WindowEnd, LoginError>>,
    R: FnOnce() -> RF,
    RF: Future<Output = Result<Vec<StoredCookie>, LoginError>>,
{
    let board_id = config.id;
    let (slot, done) = session::begin(board_id).ok_or(LoginError::AlreadyOpen)?;

    // Never reuse a profile (and any Google session in it) from an earlier run.
    let profile = profile_dir(app_data_dir, board_id);
    if !clear_for_launch(&profile) {
        return Err(LoginError::ProfileLocked);
    }
    let guard = ProfileGuard(profile.clone());
    std::fs::create_dir_all(&profile).map_err(|e| {
        log::warn!(
            "[board_login] profile dir: {}",
            sanitize_reason(&e.to_string())
        );
        LoginError::Launch
    })?;
    seed_prefs(&profile);

    let outcome = settle(
        config,
        || async {
            let end = window(done).await;
            slot.end_window();
            end
        },
        read,
    )
    .await;
    // The profile may hold a Google session: wipe it now (retrying while the
    // browser lets go); the guard covers cancellation.
    remove_profile(&profile).await;
    drop(guard);

    match outcome? {
        Outcome::Connected(cookies) => {
            write_cookies(app_data_dir, board_id, &cookies).map_err(|e| {
                log::warn!("[board_login] export: {}", sanitize_reason(&e.to_string()));
                LoginError::ReadBack
            })?;
            write_auth_status(app_data_dir, board_id, true);
            Ok(true)
        }
        Outcome::NotConnected | Outcome::Unknown => Ok(false),
    }
}

#[cfg(test)]
mod tests;
