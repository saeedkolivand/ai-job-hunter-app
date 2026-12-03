//! `run_at` against local stub servers: fallback, error precedence, source flag.

use super::*;
use crate::commands::nearby_companies::tests::wire::stub;

const BERLIN: (f64, f64) = (52.52, 13.405);
const PHOTON_OK: &str = r#"{"features":[{"type":"Feature","properties":{"osm_type":"N","osm_id":1,"osm_key":"office","osm_value":"it","name":"Photon Co"},"geometry":{"type":"Point","coordinates":[13.406,52.521]}}]}"#;
const OVERPASS_OK: &str = r#"{"elements":[{"type":"node","id":7,"lat":52.521,"lon":13.406,"tags":{"name":"Op Co","office":"it"}}]}"#;
/// Nothing listens here, so reaching it is a (fast) network failure.
const DEAD: &str = "http://127.0.0.1:1/";

#[tokio::test]
async fn overpass_failure_then_photon_success_is_limited() {
    let op = stub("502 Bad Gateway", Some("")).await;
    let ph = stub("200 OK", Some(PHOTON_OK)).await;
    let (res, source) = run_at(&op, &ph, BERLIN, 2000, "software").await.unwrap();
    assert_eq!(source, "photon");
    assert!(res.limited);
    assert_eq!(res.companies.len(), 1);
    assert_eq!(res.companies[0].name, "Photon Co");
}

#[tokio::test]
async fn both_failing_returns_the_original_overpass_error() {
    let op = stub("429 Too Many Requests", Some("")).await;
    let ph = stub("500 Internal Server Error", Some("")).await;
    let (err, fallback) = run_at(&op, &ph, BERLIN, 2000, "software")
        .await
        .unwrap_err();
    assert!(matches!(err, AppError::RateLimited(_)), "{err:?}");
    assert!(
        fallback.is_some_and(|d| !d.is_empty()),
        "fallback description missing"
    );
}

#[tokio::test]
async fn overpass_success_never_touches_photon() {
    let op = stub("200 OK", Some(OVERPASS_OK)).await;
    let (res, source) = run_at(&op, DEAD, BERLIN, 2000, "software").await.unwrap();
    assert_eq!(source, "overpass");
    assert!(!res.limited);
    assert_eq!(res.companies[0].name, "Op Co");
}
