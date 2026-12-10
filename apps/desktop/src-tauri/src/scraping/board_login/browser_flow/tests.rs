use std::cell::Cell;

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
    vec![cookie(
        "li_at",
        ".www.linkedin.com",
        "AQEDAR0123456789abcdef",
    )]
}

const ENDS: [WindowEnd; 3] = [WindowEnd::Closed, WindowEnd::Finished, WindowEnd::TimedOut];

#[test]
fn a_board_with_a_predicate_is_decided_by_cookies_however_the_window_ended() {
    let cfg = get_config("linkedin").unwrap();
    for end in ENDS {
        assert!(matches!(decide(cfg, end, li_at()), Outcome::Connected(c) if c.len() == 1));
        let short = vec![cookie("li_at", ".linkedin.com", "short")];
        assert!(matches!(decide(cfg, end, short), Outcome::NotConnected));
        assert!(matches!(decide(cfg, end, vec![]), Outcome::NotConnected));
    }
}

#[test]
fn a_board_without_a_predicate_needs_done_and_an_in_scope_cookie() {
    let c = || vec![cookie("CTK", ".indeed.com", "0123456789abcdef")];
    for id in ["indeed", "xing", "glassdoor"] {
        let cfg = get_config(id).unwrap();
        assert!(
            matches!(decide(cfg, WindowEnd::Finished, c()), Outcome::Connected(_)),
            "{id}"
        );
        // Closing the window or timing out never confirms it.
        for end in [WindowEnd::Closed, WindowEnd::TimedOut] {
            assert!(
                matches!(decide(cfg, end, c()), Outcome::Unknown),
                "{id} {end:?}"
            );
        }
        // Done with nothing in scope is not a sign-in.
        assert!(
            matches!(decide(cfg, WindowEnd::Finished, vec![]), Outcome::Unknown),
            "{id}"
        );
    }
}

#[tokio::test]
async fn every_window_end_is_read_back() {
    let cfg = get_config("linkedin").unwrap();
    for end in [WindowEnd::Closed, WindowEnd::Finished, WindowEnd::TimedOut] {
        let read = Cell::new(false);
        let out = settle(
            cfg,
            || async move { Ok(end) },
            || async {
                read.set(true);
                Ok(li_at())
            },
        )
        .await
        .unwrap();
        assert!(read.get(), "{end:?} must be read back");
        assert!(matches!(out, Outcome::Connected(_)), "{end:?}");
    }
}

#[tokio::test]
async fn a_failed_launch_skips_the_read_back() {
    let cfg = get_config("linkedin").unwrap();
    let read = Cell::new(false);
    let err = settle(
        cfg,
        || async { Err(LoginError::Launch) },
        || async {
            read.set(true);
            Ok(vec![])
        },
    )
    .await
    .unwrap_err();
    assert_eq!(err, LoginError::Launch);
    assert!(!read.get());
}

#[tokio::test]
async fn a_failed_read_back_is_an_error_not_a_disconnect() {
    let cfg = get_config("linkedin").unwrap();
    let err = settle(
        cfg,
        || async { Ok(WindowEnd::Closed) },
        || async { Err(LoginError::ReadBack) },
    )
    .await
    .unwrap_err();
    assert_eq!(err, LoginError::ReadBack);
}

#[test]
fn error_codes_are_stable_and_carry_no_detail() {
    assert_eq!(LoginError::AlreadyOpen.code(), "alreadyOpen");
    assert_eq!(LoginError::FlatpakUnsupported.code(), "flatpakUnsupported");
}

// ── orchestration (`login_with`) with injected effects and a temp data dir ───

fn seed_session(dir: &Path, board: &str) {
    write_cookies(dir, board, &[cookie("keep", ".x.com", "v")]).unwrap();
    write_auth_status(dir, board, true);
}

fn leave_profile_files(dir: &Path, board: &str) {
    let p = profile_dir(dir, board);
    std::fs::create_dir_all(p.join("Default")).unwrap();
    std::fs::write(p.join("Default").join("Cookies"), b"google session").unwrap();
}

#[tokio::test]
async fn a_failed_read_back_wipes_the_profile_keeps_the_session_and_frees_the_slot() {
    let tmp = tempfile::tempdir().unwrap();
    let cfg = get_config("indeed").unwrap();
    seed_session(tmp.path(), cfg.id);
    let err = login_with(
        tmp.path(),
        cfg,
        |_| async {
            leave_profile_files(tmp.path(), cfg.id);
            Ok(WindowEnd::Closed)
        },
        || async { Err(LoginError::ReadBack) },
    )
    .await
    .unwrap_err();
    assert_eq!(err, LoginError::ReadBack);
    assert!(!profile_dir(tmp.path(), cfg.id).exists());
    assert_eq!(load_cookies(tmp.path(), cfg.id).len(), 1);
    assert!(get_status(tmp.path(), cfg.id));
    assert!(session::begin(cfg.id).is_some(), "slot must be released");
}

#[tokio::test]
async fn a_failed_launch_also_wipes_and_frees() {
    let tmp = tempfile::tempdir().unwrap();
    let cfg = get_config("xing").unwrap();
    let err = login_with(
        tmp.path(),
        cfg,
        |_| async {
            leave_profile_files(tmp.path(), cfg.id);
            Err(LoginError::Launch)
        },
        || async { Ok(vec![]) },
    )
    .await
    .unwrap_err();
    assert_eq!(err, LoginError::Launch);
    assert!(!profile_dir(tmp.path(), cfg.id).exists());
    assert!(session::begin(cfg.id).is_some());
}

#[tokio::test]
async fn a_stale_profile_is_removed_before_launch_and_a_connect_is_persisted() {
    let tmp = tempfile::tempdir().unwrap();
    let cfg = get_config("glassdoor").unwrap();
    leave_profile_files(tmp.path(), cfg.id);
    let profile = profile_dir(tmp.path(), cfg.id);
    let ok = login_with(
        tmp.path(),
        cfg,
        |_| async {
            assert!(
                !profile.join("Default").join("Cookies").exists(),
                "stale session reused"
            );
            Ok(WindowEnd::Finished)
        },
        || async { Ok(vec![cookie("GD", ".glassdoor.com", "0123456789abcdef")]) },
    )
    .await
    .unwrap();
    assert!(ok);
    assert!(get_status(tmp.path(), cfg.id));
    assert_eq!(load_cookies(tmp.path(), cfg.id).len(), 1);
    assert!(!profile.exists());
}

#[tokio::test]
async fn done_is_only_accepted_while_the_window_phase_runs() {
    let tmp = tempfile::tempdir().unwrap();
    let cfg = get_config("linkedin").unwrap();
    login_with(
        tmp.path(),
        cfg,
        |_| async {
            assert!(session::is_open(cfg.id));
            Ok(WindowEnd::Closed)
        },
        || async {
            assert!(
                !session::is_open(cfg.id),
                "UI must not offer Done during read-back"
            );
            assert!(!session::request_finish(cfg.id));
            assert!(session::begin(cfg.id).is_none(), "still in flight");
            Ok(vec![])
        },
    )
    .await
    .unwrap();
}
