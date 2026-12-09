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
