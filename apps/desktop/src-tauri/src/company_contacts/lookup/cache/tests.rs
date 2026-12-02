use std::sync::atomic::{AtomicUsize, Ordering};

use super::*;

fn always(_: &u32) -> bool {
    true
}

#[tokio::test]
async fn second_call_within_ttl_reuses_the_result() {
    let memo = Memo::<u32>::new(Duration::from_secs(60));
    let runs = AtomicUsize::new(0);
    let run = || async {
        runs.fetch_add(1, Ordering::SeqCst);
        7
    };
    assert_eq!(memo.get_or_run("acme.de", always, run).await, 7);
    assert_eq!(memo.get_or_run("acme.de", always, run).await, 7);
    assert_eq!(runs.load(Ordering::SeqCst), 1);
    memo.get_or_run("other.de", always, run).await;
    assert_eq!(runs.load(Ordering::SeqCst), 2, "keys are independent");
}

#[tokio::test]
async fn concurrent_callers_share_one_run() {
    let memo = Memo::<u32>::new(Duration::from_secs(60));
    let runs = AtomicUsize::new(0);
    let run = || async {
        runs.fetch_add(1, Ordering::SeqCst);
        tokio::time::sleep(Duration::from_millis(50)).await;
        9
    };
    let (a, b, c) = tokio::join!(
        memo.get_or_run("k", always, run),
        memo.get_or_run("k", always, run),
        memo.get_or_run("k", always, run)
    );
    assert_eq!((a, b, c), (9, 9, 9));
    assert_eq!(runs.load(Ordering::SeqCst), 1, "in-flight guard");
}

#[tokio::test]
async fn expired_entries_rerun_and_uncacheable_results_are_not_stored() {
    let memo = Memo::<u32>::new(Duration::from_millis(20));
    let runs = AtomicUsize::new(0);
    let run = || async {
        runs.fetch_add(1, Ordering::SeqCst);
        1
    };
    memo.get_or_run("k", always, run).await;
    tokio::time::sleep(Duration::from_millis(40)).await;
    memo.get_or_run("k", always, run).await;
    assert_eq!(runs.load(Ordering::SeqCst), 2, "ttl expired");
    let memo = Memo::<u32>::new(Duration::from_secs(60));
    let never = |_: &u32| false;
    memo.get_or_run("k", never, run).await;
    memo.get_or_run("k", never, run).await;
    assert_eq!(runs.load(Ordering::SeqCst), 4, "not cacheable");
}

#[tokio::test]
async fn store_is_bounded() {
    let memo = Memo::<u32>::new(Duration::from_secs(60));
    for i in 0..(MAX_ENTRIES + 10) {
        memo.get_or_run(&format!("k{i}"), always, || async { 1 })
            .await;
    }
    assert!(memo.entries.lock().unwrap().len() <= MAX_ENTRIES);
}
