use super::*;

fn cookie(name: &str, domain: &str, value: &str) -> StoredCookie {
    StoredCookie {
        name: name.into(),
        value: value.into(),
        domain: domain.into(),
        path: "/".into(),
        expires: None,
        http_only: true,
        secure: true,
    }
}

fn li_at() -> Vec<StoredCookie> {
    vec![cookie("li_at", ".linkedin.com", "AQEDAR0123456789abcdef")]
}

fn rb(cookies: Vec<StoredCookie>, url: Option<&str>) -> Readback {
    Readback {
        cookies,
        landed_url: url.map(String::from),
    }
}

#[test]
fn window_args_are_plain_and_not_automated() {
    let launch = BrowserLaunch::NativePath("/usr/bin/chrome".into());
    let (prog, args) = window_command(&launch, Path::new("/p/profile"), "https://x.test/login");
    assert_eq!(prog, OsString::from("/usr/bin/chrome"));
    let joined: Vec<String> = args
        .iter()
        .map(|a| a.to_string_lossy().into_owned())
        .collect();
    assert!(joined.contains(&"--user-data-dir=/p/profile".to_string()));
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

#[test]
fn flatpak_window_mounts_profile() {
    let launch = BrowserLaunch::FlatpakApp("com.google.Chrome".into());
    let (prog, args) = window_command(&launch, Path::new("/p/profile"), "https://x.test");
    assert_eq!(prog, OsString::from("flatpak"));
    assert_eq!(args[0], OsString::from("run"));
    assert_eq!(args[1], OsString::from("--filesystem=/p/profile"));
    assert_eq!(args[2], OsString::from("com.google.Chrome"));
}

#[test]
fn session_restore_is_seeded_and_merged() {
    let fresh = with_session_restore(None).unwrap();
    assert_eq!(
        serde_json::from_str::<Value>(&fresh).unwrap()["session"]["restore_on_startup"],
        1
    );
    let merged =
        with_session_restore(Some(r#"{"a":1,"session":{"x":2,"restore_on_startup":5}}"#)).unwrap();
    let v: Value = serde_json::from_str(&merged).unwrap();
    assert_eq!(
        (
            v["a"].as_i64(),
            v["session"]["x"].as_i64(),
            v["session"]["restore_on_startup"].as_i64()
        ),
        (Some(1), Some(2), Some(1))
    );
    assert!(with_session_restore(Some(r#"{"session":{"restore_on_startup":1}}"#)).is_none());
    assert!(with_session_restore(Some("not json")).is_none());
}

#[test]
fn scope_drops_foreign_cookies() {
    let kept = scope_cookies(
        "https://www.linkedin.com/login",
        vec![
            cookie("li_at", ".linkedin.com", "v"),
            cookie("JSESSIONID", "www.linkedin.com", "v"),
            cookie("SID", ".google.com", "secret"),
            cookie("evil", "notlinkedin.com", "v"),
        ],
    );
    let names: Vec<_> = kept.iter().map(|c| c.name.as_str()).collect();
    assert_eq!(names, ["li_at", "JSESSIONID"]);
}

#[test]
fn connected_by_cookie_predicate() {
    let cfg = get_config("linkedin").unwrap();
    assert!(is_connected(cfg, &rb(li_at(), None)));
    assert!(!is_connected(
        cfg,
        &rb(vec![cookie("li_at", ".linkedin.com", "short")], None)
    ));
}

#[test]
fn connected_by_landing_url() {
    let cfg = get_config("indeed").unwrap();
    let c = vec![cookie("CTK", ".indeed.com", "v")];
    assert!(is_connected(
        cfg,
        &rb(c.clone(), Some("https://www.indeed.com/"))
    ));
    assert!(!is_connected(
        cfg,
        &rb(c.clone(), Some("https://secure.indeed.com/auth?x=1"))
    ));
    assert!(!is_connected(cfg, &rb(c, None)));
    assert!(!is_connected(
        cfg,
        &rb(vec![], Some("https://www.indeed.com/"))
    ));
}

#[tokio::test]
async fn timeout_skips_read_back() {
    let cfg = get_config("linkedin").unwrap();
    let out = settle(cfg, WindowEnd::TimedOut, || async {
        panic!("must not read back")
    })
    .await
    .unwrap();
    assert!(out.is_none());
}

#[tokio::test]
async fn closed_window_reads_back_and_decides() {
    let cfg = get_config("linkedin").unwrap();
    let ok = settle(cfg, WindowEnd::Closed, || async { Ok(rb(li_at(), None)) })
        .await
        .unwrap();
    assert_eq!(ok.unwrap().len(), 1);
    let none = settle(cfg, WindowEnd::Closed, || async { Ok(rb(vec![], None)) })
        .await
        .unwrap();
    assert!(none.is_none());
    let err = settle(cfg, WindowEnd::Closed, || async { Err(anyhow!("boom")) }).await;
    assert!(err.is_err());
}
