//! The plain sign-in window: the user's own Chrome/Edge as a child process with
//! no CDP and no automation flags, plus the wait / finish / timeout logic.

use std::ffi::OsString;
use std::io;
use std::path::Path;
use std::time::Duration;

use tokio::sync::Notify;

/// How the window ended. Every variant is followed by a read-back.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum WindowEnd {
    /// The user closed it.
    Closed,
    /// The user pressed "Done"; the window was closed for them.
    Finished,
    /// Left open past the timeout; the window was closed for them.
    TimedOut,
}

/// Effects of the running window, injectable for tests.
pub(crate) trait BrowserWindow {
    /// Resolves when the browser process has exited.
    async fn wait(&mut self) -> io::Result<()>;
    /// Ask the browser to quit so it flushes cookies (SIGTERM / WM_CLOSE).
    fn close_gracefully(&mut self);
    async fn kill(&mut self);
}

pub(crate) async fn drive_window<W: BrowserWindow>(
    w: &mut W,
    done: &Notify,
    timeout: Duration,
    grace: Duration,
) -> io::Result<WindowEnd> {
    tokio::select! {
        r = w.wait() => r.map(|()| WindowEnd::Closed),
        () = done.notified() => {
            shut_down(w, grace).await;
            Ok(WindowEnd::Finished)
        }
        () = tokio::time::sleep(timeout) => {
            shut_down(w, grace).await;
            Ok(WindowEnd::TimedOut)
        }
    }
}

async fn shut_down<W: BrowserWindow>(w: &mut W, grace: Duration) {
    w.close_gracefully();
    if tokio::time::timeout(grace, w.wait()).await.is_err() {
        w.kill().await;
    }
}

/// Program + args for the sign-in window. Deliberately no remote-debugging,
/// headless or automation switches. No password/card saving or sync either.
pub(crate) fn window_command(exe: &Path, profile: &Path, url: &str) -> (OsString, Vec<OsString>) {
    let args: Vec<OsString> = vec![
        format!("--user-data-dir={}", profile.display()).into(),
        "--no-first-run".into(),
        "--no-default-browser-check".into(),
        "--disable-sync".into(),
        // Closing the last window must end the process (it does not on macOS
        // otherwise, and background mode would keep it alive elsewhere).
        "--disable-background-mode".into(),
        "--restore-last-session".into(),
        url.into(),
    ];
    (exe.as_os_str().to_owned(), args)
}

pub(crate) struct ChildWindow(tokio::process::Child);

impl ChildWindow {
    pub(crate) fn spawn(exe: &Path, profile: &Path, url: &str) -> io::Result<Self> {
        let (program, args) = window_command(exe, profile, url);
        // kill_on_drop: if the command future is dropped (app exit) the window goes too.
        tokio::process::Command::new(program)
            .args(args)
            .kill_on_drop(true)
            .spawn()
            .map(Self)
    }
}

impl BrowserWindow for ChildWindow {
    async fn wait(&mut self) -> io::Result<()> {
        self.0.wait().await.map(|_| ())
    }

    fn close_gracefully(&mut self) {
        let Some(pid) = self.0.id() else { return };
        use crate::platform::NoWindow;
        #[cfg(windows)]
        let mut cmd = std::process::Command::new("taskkill");
        #[cfg(windows)]
        cmd.args(["/PID", &pid.to_string()]);
        #[cfg(not(windows))]
        let mut cmd = std::process::Command::new("kill");
        #[cfg(not(windows))]
        cmd.args(["-TERM", &pid.to_string()]);
        let _ = cmd
            .no_window()
            .stdout(std::process::Stdio::null())
            .stderr(std::process::Stdio::null())
            .status();
    }

    async fn kill(&mut self) {
        let _ = self.0.kill().await;
    }
}

#[cfg(test)]
mod tests;
