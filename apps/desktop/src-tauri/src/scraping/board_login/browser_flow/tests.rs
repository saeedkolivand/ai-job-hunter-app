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

#[test]
fn linkedin_is_connected_by_its_auth_cookie() {
    let cfg = get_config("linkedin").unwrap();
    assert!(matches!(decide(cfg, li_at()), Outcome::Connected(c) if c.len() == 1));
    let short = vec![cookie("li_at", ".linkedin.com", "short")];
    assert!(matches!(decide(cfg, short), Outcome::NotConnected));
    assert!(matches!(decide(cfg, vec![]), Outcome::NotConnected));
}

#[test]
fn boards_without_a_verified_marker_are_never_confirmed() {
    for id in ["indeed", "xing", "glassdoor"] {
        let cfg = get_config(id).unwrap();
        // Tracking cookies are always present; they must not read as a sign-in.
        let c = vec![cookie("CTK", ".indeed.com", "0123456789abcdef")];
        assert!(matches!(decide(cfg, c), Outcome::Unknown), "{id}");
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
