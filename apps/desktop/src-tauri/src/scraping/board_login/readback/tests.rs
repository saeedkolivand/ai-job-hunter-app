use std::cell::Cell;

use super::*;

/// Renders what chromiumoxide will really hand to the browser: the config's
/// Debug output (its switch list is private).
fn rendered(profile: &Path) -> (BrowserConfig, String) {
    let cfg = readback_config(PathBuf::from("/usr/bin/chrome"), profile).unwrap();
    let dbg = format!("{cfg:?}");
    (cfg, dbg)
}

#[test]
fn readback_opens_the_signed_in_profile_not_chromiumoxides_temp_one() {
    let (cfg, _) = rendered(Path::new("/p/profile"));
    assert_eq!(cfg.user_data_dir.as_deref(), Some(Path::new("/p/profile")));
}

#[test]
fn readback_switches_are_bare_keys_chromiumoxide_can_render() {
    // A leading dash would be rendered as `----key` and ignored by Chrome.
    for s in READBACK_SWITCHES {
        assert!(!s.starts_with('-') && !s.contains('='), "{s}");
    }
    let (_, dbg) = rendered(Path::new("/p"));
    assert!(
        !dbg.contains("key: \"-"),
        "a switch key carries a dash: {dbg}"
    );
    assert!(dbg.contains("no-first-run"));
}

#[test]
fn readback_drops_the_default_mock_keychain_and_automation_switches() {
    let (_, dbg) = rendered(Path::new("/p"));
    assert!(dbg.contains("disable_default_args: true"));
    for bad in ["mock-keychain", "enable-automation", "store=basic"] {
        assert!(!dbg.contains(bad), "{bad}");
    }
}

#[tokio::test]
async fn retry_succeeds_after_transient_failures() {
    let calls = Cell::new(0);
    let out = retry(3, Duration::from_millis(1), || {
        calls.set(calls.get() + 1);
        let n = calls.get();
        async move {
            if n < 3 {
                Err(anyhow!("locked"))
            } else {
                Ok(n)
            }
        }
    })
    .await
    .unwrap();
    assert_eq!((out, calls.get()), (3, 3));
}

#[tokio::test]
async fn retry_gives_up_with_the_last_error() {
    let calls = Cell::new(0);
    let err = retry::<(), _, _>(2, Duration::from_millis(1), || {
        calls.set(calls.get() + 1);
        async { Err(anyhow!("still locked")) }
    })
    .await
    .unwrap_err();
    assert_eq!(calls.get(), 2);
    assert!(err.to_string().contains("still locked"));
}
