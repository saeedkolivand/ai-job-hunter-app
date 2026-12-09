use super::*;

/// Fake browser: `exits_on_close` decides whether the graceful close works.
struct Fake {
    exits_on_close: bool,
    exited: bool,
    log: Vec<&'static str>,
    natural_exit_after: Option<Duration>,
}

impl Fake {
    fn new(exits_on_close: bool) -> Self {
        Self {
            exits_on_close,
            exited: false,
            log: vec![],
            natural_exit_after: None,
        }
    }
}

impl BrowserWindow for Fake {
    async fn wait(&mut self) -> io::Result<()> {
        if let Some(d) = self.natural_exit_after {
            tokio::time::sleep(d).await;
            return Ok(());
        }
        if self.exited {
            return Ok(());
        }
        std::future::pending().await
    }
    fn close_gracefully(&mut self) {
        self.log.push("close");
        if self.exits_on_close {
            self.exited = true;
        }
    }
    async fn kill(&mut self) {
        self.log.push("kill");
        self.exited = true;
    }
}

const LONG: Duration = Duration::from_secs(300);
const GRACE: Duration = Duration::from_secs(5);

#[tokio::test(start_paused = true)]
async fn user_closing_the_window_ends_it_without_touching_it() {
    let mut w = Fake::new(true);
    w.natural_exit_after = Some(Duration::from_secs(2));
    let end = drive_window(&mut w, &Notify::new(), LONG, GRACE)
        .await
        .unwrap();
    assert_eq!(end, WindowEnd::Closed);
    assert!(w.log.is_empty());
}

#[tokio::test(start_paused = true)]
async fn done_closes_gracefully_and_does_not_kill() {
    let mut w = Fake::new(true);
    let done = Notify::new();
    done.notify_one();
    let end = drive_window(&mut w, &done, LONG, GRACE).await.unwrap();
    assert_eq!(end, WindowEnd::Finished);
    assert_eq!(w.log, ["close"]);
}

#[tokio::test(start_paused = true)]
async fn done_kills_a_browser_that_ignores_the_close() {
    let mut w = Fake::new(false);
    let done = Notify::new();
    done.notify_one();
    let end = drive_window(&mut w, &done, LONG, GRACE).await.unwrap();
    assert_eq!(end, WindowEnd::Finished);
    assert_eq!(w.log, ["close", "kill"]);
}

#[tokio::test(start_paused = true)]
async fn timeout_closes_the_window_so_it_can_still_be_read_back() {
    let mut w = Fake::new(true);
    let end = drive_window(&mut w, &Notify::new(), LONG, GRACE)
        .await
        .unwrap();
    assert_eq!(end, WindowEnd::TimedOut);
    assert_eq!(w.log, ["close"]);
}

#[test]
fn window_args_are_plain_and_not_automated() {
    let (prog, args) = window_command(
        Path::new("/usr/bin/chrome"),
        Path::new("/p/profile"),
        "https://x.test/login",
    );
    assert_eq!(prog, OsString::from("/usr/bin/chrome"));
    let joined: Vec<String> = args
        .iter()
        .map(|a| a.to_string_lossy().into_owned())
        .collect();
    assert!(joined.contains(&"--user-data-dir=/p/profile".to_string()));
    assert!(joined.contains(&"--disable-sync".to_string()));
    assert_eq!(joined.last().unwrap(), "https://x.test/login");
    for bad in [
        "remote-debugging",
        "enable-automation",
        "headless",
        "AutomationControlled",
    ] {
        assert!(
            joined.iter().all(|a| !a.contains(bad)),
            "{bad} must not be passed"
        );
    }
}
