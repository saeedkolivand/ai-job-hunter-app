use std::cell::Cell;

use super::*;

#[test]
fn readback_args_never_carry_the_mock_keychain_or_automation_flags() {
    let args = readback_args(Path::new("/p/profile")).join(" ");
    for bad in ["password-store", "use-mock-keychain", "enable-automation"] {
        assert!(!args.contains(bad), "{bad} must not be passed");
    }
    assert!(args.contains("--user-data-dir=/p/profile"));
}

#[test]
fn readback_config_disables_chromiumoxide_default_args() {
    let cfg = readback_config(PathBuf::from("/usr/bin/chrome"), Path::new("/p")).unwrap();
    assert!(format!("{cfg:?}").contains("disable_default_args: true"));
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
