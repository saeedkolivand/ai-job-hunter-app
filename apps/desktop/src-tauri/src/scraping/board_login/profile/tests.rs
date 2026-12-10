use super::*;

fn cookie(name: &str, domain: &str) -> StoredCookie {
    StoredCookie {
        name: name.into(),
        value: "v".into(),
        domain: domain.into(),
        path: "/".into(),
        expires: None,
        http_only: true,
        secure: true,
    }
}

#[test]
fn prefs_are_seeded_into_a_fresh_profile() {
    let v: Value = serde_json::from_str(&with_prefs(None).unwrap()).unwrap();
    assert_eq!(v["session"]["restore_on_startup"], 1);
    assert_eq!(v["credentials_enable_service"], false);
    assert_eq!(v["profile"]["password_manager_enabled"], false);
    assert_eq!(v["autofill"]["profile_enabled"], false);
    assert_eq!(v["autofill"]["credit_card_enabled"], false);
}

#[test]
fn prefs_merge_keeps_unrelated_keys_and_overrides_ours() {
    let merged = with_prefs(Some(
        r#"{"a":1,"session":{"x":2,"restore_on_startup":5},"autofill":{"profile_enabled":true}}"#,
    ))
    .unwrap();
    let v: Value = serde_json::from_str(&merged).unwrap();
    assert_eq!(v["a"], 1);
    assert_eq!(v["session"]["x"], 2);
    assert_eq!(v["session"]["restore_on_startup"], 1);
    assert_eq!(v["autofill"]["profile_enabled"], false);
}

#[test]
fn prefs_are_untouched_when_complete_or_unparseable() {
    let full = with_prefs(None).unwrap();
    assert!(with_prefs(Some(&full)).is_none());
    assert!(with_prefs(Some("not json")).is_none());
    assert!(with_prefs(Some("[1]")).is_none());
}

#[test]
fn seed_prefs_creates_the_file_and_keeps_an_unreadable_one() {
    let tmp = tempfile::tempdir().unwrap();
    seed_prefs(tmp.path());
    let path = tmp.path().join("Default").join("Preferences");
    assert!(std::fs::read_to_string(&path)
        .unwrap()
        .contains("restore_on_startup"));

    // A directory where the file should be: read fails with a non-NotFound error.
    let tmp2 = tempfile::tempdir().unwrap();
    let blocked = tmp2.path().join("Default").join("Preferences");
    std::fs::create_dir_all(&blocked).unwrap();
    seed_prefs(tmp2.path());
    assert!(
        blocked.is_dir(),
        "an unreadable Preferences must not be replaced"
    );
}

#[test]
fn scope_keeps_only_the_boards_domains() {
    let kept = scope_cookies(
        &["linkedin.com"],
        vec![
            cookie("li_at", ".linkedin.com"),
            cookie("JSESSIONID", ".www.linkedin.com"),
            cookie("SID", ".google.com"),
            cookie("evil", "notlinkedin.com"),
        ],
    );
    let names: Vec<_> = kept.iter().map(|c| c.name.as_str()).collect();
    assert_eq!(names, ["li_at", "JSESSIONID"]);
}

#[tokio::test]
async fn remove_profile_deletes_the_tree() {
    let tmp = tempfile::tempdir().unwrap();
    let profile = tmp.path().join("profile");
    std::fs::create_dir_all(profile.join("Default")).unwrap();
    std::fs::write(profile.join("Default").join("Cookies"), b"x").unwrap();
    remove_profile(&profile).await;
    assert!(!profile.exists());
    remove_profile(&profile).await; // already gone: no panic
}

#[test]
fn guard_removes_the_profile_on_drop() {
    let tmp = tempfile::tempdir().unwrap();
    let profile = tmp.path().join("profile");
    std::fs::create_dir_all(&profile).unwrap();
    drop(ProfileGuard(profile.clone()));
    assert!(!profile.exists());
}

#[test]
fn clear_for_launch_deletes_a_leftover_and_accepts_none() {
    let tmp = tempfile::tempdir().unwrap();
    let profile = tmp.path().join("profile");
    assert!(clear_for_launch(&profile));
    std::fs::create_dir_all(profile.join("Default")).unwrap();
    assert!(clear_for_launch(&profile));
    assert!(!profile.exists());
}

#[test]
fn sweep_removes_only_configured_boards_profiles() {
    let tmp = tempfile::tempdir().unwrap();
    let state = tmp.path().join("browser-state");
    for board in ["linkedin", "not-a-board"] {
        std::fs::create_dir_all(state.join(board).join("profile")).unwrap();
        std::fs::write(state.join(board).join("cookies.json"), b"[]").unwrap();
    }
    sweep_profiles(tmp.path());
    assert!(!state.join("linkedin").join("profile").exists());
    assert!(state.join("linkedin").join("cookies.json").exists());
    assert!(state.join("not-a-board").join("profile").exists());
    sweep_profiles(&tmp.path().join("missing")); // no panic
}
