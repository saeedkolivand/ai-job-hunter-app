use std::sync::Mutex;

use super::*;
use crate::scraping::search_pairs::{expand, SearchLocation};

fn template() -> BoardSearchInput {
    BoardSearchInput {
        query: String::new(),
        location: None,
        amount: 25,
        pages: 10,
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

fn loc(l: &str, cc: Option<&str>) -> SearchLocation {
    SearchLocation {
        location: l.into(),
        country_code: cc.map(Into::into),
    }
}

/// An explicit market on one pair must not become the market of the same text
/// typed without one, and the geocoder is asked once for the uncoded text.
#[tokio::test]
async fn an_explicit_country_never_poisons_the_derived_cache() {
    let mut pairs = expand(
        &template(),
        &["rust".into(), "go".into()],
        &[loc("Amsterdam", None), loc("Amsterdam", Some("us"))],
    )
    .unwrap();
    let calls = Mutex::new(0u32);
    let ok = backfill_pairs_with(
        &tokio_util::sync::CancellationToken::new(),
        &mut pairs,
        |_| {
            *calls.lock().unwrap() += 1;
            async { Some("nl".to_string()) }
        },
    )
    .await;

    assert!(ok);
    let got: Vec<_> = pairs
        .iter()
        .map(|p| (p.query.as_str(), p.country_code.as_deref()))
        .collect();
    assert_eq!(
        got,
        [
            ("rust", Some("nl")),
            ("rust", Some("us")),
            ("go", Some("nl")),
            ("go", Some("us"))
        ]
    );
    assert_eq!(
        *calls.lock().unwrap(),
        1,
        "derived once, reused for the second title"
    );
}

#[tokio::test]
async fn a_failed_lookup_is_cached_as_none_not_retried() {
    let mut pairs = expand(
        &template(),
        &["a".into(), "b".into()],
        &[loc("Nowhere", None)],
    )
    .unwrap();
    let calls = Mutex::new(0u32);
    backfill_pairs_with(
        &tokio_util::sync::CancellationToken::new(),
        &mut pairs,
        |_| {
            *calls.lock().unwrap() += 1;
            async { None }
        },
    )
    .await;
    assert!(pairs.iter().all(|p| p.country_code.is_none()));
    assert_eq!(*calls.lock().unwrap(), 1);
}
