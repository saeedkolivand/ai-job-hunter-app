use super::*;

#[test]
fn second_begin_is_refused_until_the_guard_drops() {
    let (guard, _) = begin("t-session-a").expect("first");
    assert!(is_open("t-session-a"));
    assert!(begin("t-session-a").is_none());
    drop(guard);
    assert!(!is_open("t-session-a"));
    assert!(begin("t-session-a").is_some());
}

#[tokio::test]
async fn finish_wakes_the_open_window_once() {
    let (_guard, done) = begin("t-session-b").unwrap();
    assert!(request_finish("t-session-b"));
    // The permit is stored, so a finish sent before the wait is not lost.
    tokio::time::timeout(std::time::Duration::from_secs(1), done.notified())
        .await
        .expect("woken");
    assert!(!request_finish("t-session-unknown"));
}

#[test]
fn done_is_refused_once_the_window_phase_is_over_but_the_slot_stays_held() {
    let (guard, _) = begin("t-session-c").unwrap();
    assert!(is_open("t-session-c"));
    guard.end_window();
    assert!(!is_open("t-session-c"), "UI must stop offering Done");
    assert!(
        !request_finish("t-session-c"),
        "nothing consumes it any more"
    );
    assert!(begin("t-session-c").is_none(), "read-back still in flight");
    drop(guard);
    assert!(begin("t-session-c").is_some());
}
