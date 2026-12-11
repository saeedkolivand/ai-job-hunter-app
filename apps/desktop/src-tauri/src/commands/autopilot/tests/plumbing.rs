//! The command module's own plumbing: the pending-focus buffer and the concurrent-run guard.

use parking_lot::Mutex;

use super::super::run::RunGuard;
use super::super::take_pending_focus;

#[test]
fn take_pending_focus_returns_buffered_id_then_clears() {
    let buf = crate::tray::PendingFocus(Mutex::new(Some("autopilot-123".to_string())));
    assert_eq!(take_pending_focus(&buf), Some("autopilot-123".to_string()));
    // Atomic take cleared the slot — a second pull (e.g. a later focus) is empty,
    // so a cold-start deep-link focus is delivered exactly once and can't re-fire.
    assert_eq!(take_pending_focus(&buf), None);
}

#[test]
fn take_pending_focus_returns_none_when_empty() {
    let buf = crate::tray::PendingFocus(Mutex::new(None));
    assert_eq!(take_pending_focus(&buf), None);
}

// ── concurrent-run guard (item 2) ──────────────────────────────────────
// Distinct ids per test isolate the process-global RUNS_IN_FLIGHT set from
// the parallel test runner, so no #[serial] is needed.

#[test]
fn run_guard_blocks_a_second_concurrent_acquire() {
    let id = "guard-test-concurrent";
    let first = RunGuard::try_acquire(id).expect("first acquire succeeds");
    assert!(
        RunGuard::try_acquire(id).is_none(),
        "a second acquire for the same in-flight id is blocked (no double-run)"
    );
    drop(first);
    assert!(
        RunGuard::try_acquire(id).is_some(),
        "after the first guard drops, the id can be acquired again"
    );
}

#[test]
fn run_guard_distinct_ids_do_not_block_each_other() {
    let _a = RunGuard::try_acquire("guard-test-a").expect("id a acquires");
    assert!(
        RunGuard::try_acquire("guard-test-b").is_some(),
        "different autopilot ids run concurrently — the guard is per-id"
    );
}
