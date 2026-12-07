//! A legacy `target` (single `query`/`location`/`countryCode`) sent through the
//! generated request structs — the agent-CLI path — must reach the store intact.
//! `normalized_target` feeds `serde_json::to_value(&req)["target"]` to
//! `AutopilotTarget`; this is that hop minus the geocode lookup.

use super::super::*;
use crate::autopilot::AutopilotTarget;

fn stored_target(target: serde_json::Value) -> AutopilotTarget {
    let req: AutopilotCreateRequest = serde_json::from_value(serde_json::json!({
        "name": "n", "target": target, "filter": {}, "schedule": "manual",
    }))
    .expect("a legacy target is a valid request");
    let wire = serde_json::to_value(&req).unwrap();
    serde_json::from_value(wire["target"].clone())
        .expect("the request round-trips into a stored target")
}

#[test]
fn legacy_query_location_and_country_survive_the_request_round_trip() {
    let t = stored_target(serde_json::json!({
        "boards": ["linkedin"], "query": "rust", "location": "Berlin", "countryCode": "de",
    }));
    assert_eq!(t.queries, vec!["rust"]);
    assert_eq!(t.locations.len(), 1);
    assert_eq!(t.locations[0].location, "Berlin");
    assert_eq!(t.locations[0].country_code.as_deref(), Some("de"));
}

#[test]
fn a_bare_legacy_country_survives_as_a_location_less_pair() {
    let t = stored_target(serde_json::json!({
        "boards": ["linkedin"], "query": "rust", "countryCode": "de",
    }));
    assert_eq!(t.queries, vec!["rust"]);
    assert_eq!(t.locations.len(), 1);
    assert_eq!(t.locations[0].location, "");
    assert_eq!(t.locations[0].country_code.as_deref(), Some("de"));
}

#[test]
fn the_new_shape_round_trips_and_wins_over_nothing() {
    let t = stored_target(serde_json::json!({
        "boards": ["linkedin"], "queries": ["a", "b"],
        "locations": [{"location": "Berlin", "countryCode": "de"}],
    }));
    assert_eq!(t.queries, vec!["a", "b"]);
    assert_eq!(t.locations.len(), 1);
}
