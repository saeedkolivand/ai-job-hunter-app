use super::*;
use crate::error::AppError;
use crate::posting_history::signals_for;

#[test]
fn signals_pass_through_when_the_write_succeeded() {
    let mut ok = HashMap::new();
    ok.insert("acme|rust".to_string(), signals_for(0, 0, 0));
    assert_eq!(best_effort(Some(Ok(ok.clone()))), ok);
}

#[test]
fn a_write_error_degrades_to_no_signals_instead_of_failing_the_run() {
    let err = AppError::Storage("disk full".into());
    assert!(best_effort(Some(Err(err))).is_empty());
}

#[test]
fn an_unmanaged_store_yields_no_signals() {
    assert!(best_effort(None).is_empty());
}

fn summary(
    board: &str,
    error: Option<&str>,
    skipped: Option<&str>,
    truncated: Option<&str>,
) -> BoardScrapeSummary {
    BoardScrapeSummary {
        board: board.into(),
        count: 0,
        error: error.map(Into::into),
        skipped: skipped.map(Into::into),
        truncated: truncated.map(Into::into),
        notes: Vec::new(),
        health: None,
    }
}

#[test]
fn only_boards_that_ran_to_completion_advance_their_marker() {
    let all = [
        summary("ok", None, None, None),
        summary("down", Some("HTTP 503"), None, None),
        summary("login", None, Some("needs-login"), None),
        summary("partial", None, None, Some("page 3 of 5 failed")),
        // An empty successful board is evidence of absence, so it stays ok.
        summary("empty", None, None, None),
    ];
    assert_eq!(ok_boards(&all, 10).collect::<Vec<_>>(), ["ok", "empty"]);
}

#[test]
fn search_keys_separate_different_searches() {
    let mut target = crate::autopilot::AutopilotTarget {
        boards: vec!["greenhouse".into()],
        queries: vec!["rust".into()],
        locations: vec![crate::scraping::search_pairs::SearchLocation {
            location: "Berlin".into(),
            country_code: None,
        }],
        work_types: None,
        pages: 2,
        date_filter: None,
        top_n: 10,
        watched_companies_only: None,
    };
    let pair = |q: &str, l: &str| BoardSearchInput {
        query: q.into(),
        location: Some(l.into()),
        ..pair_input()
    };
    let base = target_key(&target, &pair("rust", "Berlin"));
    assert_eq!(base, target_key(&target.clone(), &pair("rust", "Berlin")));
    assert_ne!(base, target_key(&target, &pair("rust remote", "Berlin")));
    assert_ne!(base, target_key(&target, &pair("rust", "Munich")));
    target.pages = 3;
    assert_ne!(base, target_key(&target, &pair("rust", "Berlin")));
}

/// The recording call must sit AFTER the run's cancel check: a Stopped run saw
/// a partial result, and a partial result must never count as absence. Both
/// paths need an `AppHandle`, so the ordering is pinned on the source.
#[test]
fn a_stopped_autopilot_run_is_never_recorded() {
    let src = include_str!("../autopilot/run.rs");
    let cancel = src.find("cancelled before recording results").unwrap();
    let record = src.find("ghost::record_scrape(").unwrap();
    assert!(
        cancel < record,
        "record_scrape must come after the cancel check"
    );
    assert_eq!(src.matches("ghost::record_scrape(").count(), 1);
}

#[test]
fn a_stopped_manual_scrape_is_never_recorded() {
    let src = include_str!("../scrape/run.rs");
    let guard = src.find("if !cancel_token.is_cancelled()").unwrap();
    let record = src.find("ghost::record_scrape(").unwrap();
    assert!(
        guard < record,
        "record_scrape must be guarded by the cancel check"
    );
    assert_eq!(src.matches("ghost::record_scrape(").count(), 1);
}

#[test]
fn a_board_stopped_at_the_item_cap_does_not_advance_its_marker() {
    let mut capped = summary("capped", None, None, None);
    capped.count = 10;
    let mut under = summary("under", None, None, None);
    under.count = 9;
    let all = [capped, under];
    assert_eq!(ok_boards(&all, 10).collect::<Vec<_>>(), ["under"]);
}

#[test]
fn manual_search_keys_separate_structured_geography_and_sort() {
    let mut input = BoardSearchInput {
        latitude: Some(52.5),
        longitude: Some(13.4),
        radius_km: Some(25),
        ..pair_input()
    };
    let base = input_key(&input);
    input.radius_km = Some(100);
    assert_ne!(base, input_key(&input));
    input.radius_km = Some(25);
    input.latitude = Some(48.1);
    assert_ne!(base, input_key(&input));
    input.latitude = Some(52.5);
    input.sort_by = Some("DD".into());
    assert_ne!(base, input_key(&input));
}

/// A posting found under one pair's search is not a repost because ANOTHER pair
/// ran without it: absence is judged per (board, search), so each pair records
/// under its own key. Control: the same run recorded under one shared key does
/// read as a repost.
#[test]
fn a_job_absent_from_another_pairs_search_is_not_read_as_a_repost() {
    use crate::posting_history::{source_id, PostingHistoryStore, REPOST_GAP_DAYS};
    const DAY: u64 = 86_400_000;
    const T0: u64 = 1_700_000_000_000;
    let job = [("Acme GmbH", "Rust Engineer", "https://acme.test/1")];
    let in_city = |city: &str| {
        input_key(&BoardSearchInput {
            location: Some(city.into()),
            ..pair_input()
        })
    };
    let (berlin, munich) = (
        source_id("greenhouse", &in_city("Berlin")),
        source_id("greenhouse", &in_city("Munich")),
    );
    assert_ne!(berlin, munich, "each pair is its own source");

    let signals = |berlin: &str, munich: &str| {
        let dir = tempfile::TempDir::new().unwrap();
        let store = PostingHistoryStore::open(dir.path()).unwrap();
        let record = |src: &str, rows: &[(&str, &str, &str)], at: u64| {
            let rows = rows.iter().map(|&(c, t, u)| (c, t, u, src));
            store.record_scrape(rows, &[src.to_string()], at).unwrap()
        };
        record(berlin, &job, T0); // found under Berlin
        record(munich, &[], T0 + DAY); // Munich ran fine and lists nothing
        let seen = record(munich, &job, T0 + REPOST_GAP_DAYS * DAY); // now also under Munich
        seen.into_values().next().unwrap()
    };

    assert_eq!(signals(&berlin, &munich).repost_count, 0);
    assert_eq!(
        signals(&berlin, &berlin).repost_count,
        1,
        "control: one shared key mistakes the other pair's absence for a vanish"
    );
}

/// A plain "rust in Berlin" search; tests override what they vary.
fn pair_input() -> BoardSearchInput {
    BoardSearchInput {
        query: "rust".into(),
        location: Some("Berlin".into()),
        amount: 25,
        pages: 2,
        provider_amount: None,
        date_filter: None,
        job_type: None,
        work_types: None,
        experience_level: None,
        easy_apply: None,
        actively_hiring: None,
        verified: None,
        sort_by: None,
        country_code: None,
        latitude: None,
        longitude: None,
        radius_km: None,
        companies: Vec::new(),
    }
}
