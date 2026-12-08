//! Multi-pair scrape: one job token, merged + re-deduped results, one board-health
//! record per run, cancellation between pairs, and a single pair unchanged.

use std::sync::{Arc, Mutex};

use super::super::pairs::merge_summaries;
use super::super::*;
use crate::scraping::types::JobPosting;

mod board;

use board::{boards, pair, resolver, run, PairBoard};

#[tokio::test]
async fn a_single_pair_is_byte_identical_to_a_plain_scrape() {
    let engine = ScraperEngine::new();
    let plain = engine
        .scrape_boards_with_resolver(
            &boards(),
            pair("rust"),
            "plain".to_string(),
            None,
            None,
            std::path::Path::new("."),
            resolver(PairBoard::leak(false, None)),
        )
        .await
        .unwrap();
    let out = run(
        &engine,
        PairBoard::leak(false, None),
        vec![pair("rust")],
        "one",
        None,
        None,
    )
    .await
    .unwrap();

    assert_eq!(
        serde_json::to_value(&out.postings).unwrap(),
        serde_json::to_value(&plain.0).unwrap()
    );
    assert_eq!(
        serde_json::to_value(&out.summaries).unwrap(),
        serde_json::to_value(&plain.1).unwrap()
    );
    assert_eq!(out.runs.len(), 1);
    assert_eq!(out.runs[0].input.query, "rust");
    assert_eq!(engine.jobs.live_count().await, 0, "no token left behind");
}

#[tokio::test]
async fn pairs_run_in_order_and_the_merged_set_is_deduped_across_pairs() {
    let engine = ScraperEngine::new();
    let board = PairBoard::leak(false, None);
    let out = run(
        &engine,
        board,
        vec![pair("a"), pair("b"), pair("c")],
        "job",
        None,
        None,
    )
    .await
    .unwrap();

    assert_eq!(*board.queries.lock().unwrap(), ["a", "b", "c"]);
    // 3 pairs x [shared, own] = 6 rows; the shared one collapses to one.
    assert_eq!(out.runs.iter().map(|r| r.postings.len()).sum::<usize>(), 6);
    let titles: Vec<&str> = out.postings.iter().map(|p| p.title.as_str()).collect();
    assert_eq!(titles, ["Shared Role", "a Role", "b Role", "c Role"]);
    // Per-board count is as-fetched, summed over pairs (the overlap is the dedup).
    assert_eq!(out.summaries.len(), 1);
    assert_eq!(out.summaries[0].count, 6);
    assert_eq!(engine.jobs.live_count().await, 0);
}

#[tokio::test]
async fn a_live_item_is_streamed_once_across_pairs() {
    let engine = ScraperEngine::new();
    let seen: Arc<Mutex<Vec<String>>> = Arc::default();
    let sink = seen.clone();
    let on_item: Arc<dyn Fn(JobPosting) + Send + Sync> =
        Arc::new(move |p| sink.lock().unwrap().push(p.title));
    run(
        &engine,
        PairBoard::leak(false, None),
        vec![pair("a"), pair("b")],
        "job",
        None,
        Some(on_item),
    )
    .await
    .unwrap();

    let seen = seen.lock().unwrap();
    assert_eq!(seen.iter().filter(|t| *t == "Shared Role").count(), 1);
    assert_eq!(seen.len(), 3, "shared + a + b");
}

#[tokio::test]
async fn progress_is_one_sweep_across_pairs() {
    let engine = ScraperEngine::new();
    let seen: Arc<Mutex<Vec<f32>>> = Arc::default();
    let sink = seen.clone();
    let on_progress: Arc<dyn Fn(f32) + Send + Sync> =
        Arc::new(move |p| sink.lock().unwrap().push(p));
    run(
        &engine,
        PairBoard::leak(false, None),
        vec![pair("a"), pair("b")],
        "job",
        Some(on_progress),
        None,
    )
    .await
    .unwrap();

    let seen = seen.lock().unwrap();
    assert!(seen.windows(2).all(|w| w[0] <= w[1]), "monotonic: {seen:?}");
    assert!(seen.iter().all(|p| (0.0..=1.0).contains(p)), "{seen:?}");
    assert!(
        seen.iter().any(|p| *p <= 0.5),
        "first pair covers the first half: {seen:?}"
    );
    assert_eq!(seen.last().copied(), Some(1.0));
}

/// Health folds a failure streak per record: N pairs of one broken board must be
/// ONE failure, not N.
#[tokio::test]
async fn board_health_is_recorded_once_per_run_not_per_pair() {
    let dir = tempfile::TempDir::new().unwrap();
    let store = Arc::new(crate::scraping::BoardHealthStore::open(dir.path()).unwrap());
    let engine = ScraperEngine::new();
    engine.set_health_store(store.clone());

    let out = run(
        &engine,
        PairBoard::leak(true, None),
        vec![pair("a"), pair("b"), pair("c")],
        "run-1",
        None,
        None,
    )
    .await
    .expect("a failing board does not fail the run");

    assert_eq!(
        store.health_for("pair-board").unwrap().consecutive_failures,
        1
    );
    let attached = out.summaries[0]
        .health
        .clone()
        .expect("health rides the merged summary");
    assert_eq!(attached.consecutive_failures, 1);

    run(
        &engine,
        PairBoard::leak(true, None),
        vec![pair("a"), pair("b")],
        "run-2",
        None,
        None,
    )
    .await
    .unwrap();
    assert_eq!(
        store.health_for("pair-board").unwrap().consecutive_failures,
        2
    );
}

#[tokio::test]
async fn a_cancel_stops_the_run_between_pairs_and_keeps_what_was_found() {
    let dir = tempfile::TempDir::new().unwrap();
    let store = Arc::new(crate::scraping::BoardHealthStore::open(dir.path()).unwrap());
    let engine = ScraperEngine::new();
    engine.set_health_store(store.clone());
    let token = tokio_util::sync::CancellationToken::new();
    engine.register_token("job", token.clone()).await;
    let board = PairBoard::leak(false, Some(("a", token)));

    let out = run(
        &engine,
        board,
        vec![pair("a"), pair("b"), pair("c")],
        "job",
        None,
        None,
    )
    .await
    .expect("a stop with results in hand returns them");

    assert_eq!(
        *board.queries.lock().unwrap(),
        ["a"],
        "no pair starts after the cancel"
    );
    assert_eq!(out.runs.len(), 1);
    assert_eq!(out.postings.len(), 2);
    assert!(
        out.summaries[0].health.is_none(),
        "a stopped run is not recorded as the board's"
    );
    assert!(
        store.health_for("pair-board").is_none(),
        "no health row written on cancel"
    );
}

#[tokio::test]
async fn a_cancel_with_nothing_found_is_an_error() {
    let engine = ScraperEngine::new();
    let token = tokio_util::sync::CancellationToken::new();
    token.cancel();
    engine.register_token("job", token).await;
    let board = PairBoard::leak(false, None);

    let err = run(
        &engine,
        board,
        vec![pair("a"), pair("b")],
        "job",
        None,
        None,
    )
    .await
    .err()
    .expect("nothing ran");

    assert_eq!(err.to_string(), "scrape cancelled");
    assert!(board.queries.lock().unwrap().is_empty());
}

#[tokio::test]
async fn no_pairs_is_rejected() {
    let engine = ScraperEngine::new();
    let board = PairBoard::leak(false, None);
    assert!(run(&engine, board, Vec::new(), "job", None, None)
        .await
        .is_err());
}

/// A board that failed for one pair but answered for another worked: it must fold
/// into health as a success, not extend a failure streak.
#[tokio::test]
async fn a_board_that_answered_in_any_pair_records_as_a_success() {
    let dir = tempfile::TempDir::new().unwrap();
    let store = Arc::new(crate::scraping::BoardHealthStore::open(dir.path()).unwrap());
    let engine = ScraperEngine::new();
    engine.set_health_store(store.clone());

    let out = run(
        &engine,
        PairBoard::failing_on("b"),
        vec![pair("a"), pair("b")],
        "run-1",
        None,
        None,
    )
    .await
    .unwrap();

    assert_eq!(out.summaries[0].error, None);
    let h = store.health_for("pair-board").unwrap();
    assert_eq!(h.consecutive_failures, 0);
    assert!(h.last_success_at.is_some());
}

#[tokio::test]
async fn a_board_that_failed_every_pair_stays_a_failure() {
    let engine = ScraperEngine::new();
    let out = run(
        &engine,
        PairBoard::leak(true, None),
        vec![pair("a"), pair("b")],
        "run-1",
        None,
        None,
    )
    .await
    .unwrap();
    assert_eq!(out.summaries[0].error.as_deref(), Some("board error"));
}

fn summary(board: &str, notes: &[&str]) -> BoardScrapeSummary {
    BoardScrapeSummary {
        board: board.into(),
        count: 1,
        error: None,
        skipped: None,
        truncated: None,
        notes: notes.iter().map(|n| n.to_string()).collect(),
        health: None,
    }
}

#[test]
fn counted_notes_add_up_across_pairs_and_other_notes_stay_distinct() {
    let a = [summary(
        "x",
        &[
            "location-filtered:2",
            "work-type-filtered:0",
            "guessed-market:de",
        ],
    )];
    let b = [summary(
        "x",
        &[
            "location-filtered:2",
            "work-type-filtered:0",
            "guessed-market:de",
            "broadened:fr",
        ],
    )];
    let merged = merge_summaries([a.as_slice(), b.as_slice()].into_iter());
    assert_eq!(
        merged[0].notes,
        [
            "location-filtered:4",
            "work-type-filtered:0",
            "guessed-market:de",
            "broadened:fr"
        ]
    );
}

#[test]
fn a_counted_note_present_in_one_pair_only_is_kept() {
    let a = [summary("x", &[])];
    let b = [summary("x", &["location-filtered:3"])];
    let merged = merge_summaries([a.as_slice(), b.as_slice()].into_iter());
    assert_eq!(merged[0].notes, ["location-filtered:3"]);
}
