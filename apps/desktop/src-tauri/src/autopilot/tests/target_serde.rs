//! `AutopilotTarget` / `AutopilotFilter` as persisted: the legacy `board` string, the lenient
//! `workTypes` parse, and the optional fields that must stay off the wire when unset.

use super::super::*;
use super::support::*;
use crate::scraping::search_pairs::SearchLocation;
use crate::scraping::types::WorkType;

fn loc(location: &str, country_code: Option<&str>) -> SearchLocation {
    SearchLocation {
        location: location.into(),
        country_code: country_code.map(Into::into),
    }
}

#[test]
fn test_autopilot_target_serialization() {
    let target = AutopilotTarget {
        queries: vec!["software engineer".to_string()],
        locations: vec![loc("Berlin", None)],
        pages: 5,
        ..target_fixture()
    };
    let json = serde_json::to_string(&target);
    assert!(json.is_ok());
}

// ── `parse_work_types_lenient` — the only persisted, data-loss-capable path ──
//
// MUTATION CHECK for all four tests below: replace the `work_types` field's
// attributes with the naive
// `#[serde(default)] pub work_types: Option<Vec<crate::scraping::types::WorkType>>`
// (delete `deserialize_with = "parse_work_types_lenient"`). Every one of these
// tests goes red — `work_types_mixed_validity_drops_bad_entry_keeps_boards_and_query`
// because stock `Vec<WorkType>::deserialize` fails the WHOLE array (and so the
// whole `from_value::<AutopilotTarget>` call) on the one unrecognised entry
// instead of dropping it, which is exactly the data-loss path
// `AutopilotStore::load` → `save()` this field's doc warns about. Restore
// after checking.

#[test]
fn work_types_mixed_validity_drops_bad_entry_keeps_boards_and_query() {
    let raw = serde_json::json!({
        "boards": ["linkedin"],
        "query": "rust",
        "pages": 1,
        "workTypes": ["remote", "bogus", "hybrid"],
    });
    let target: AutopilotTarget = serde_json::from_value(raw)
        .expect("a single unrecognised workTypes entry must not fail the whole target");
    assert_eq!(target.boards, vec!["linkedin".to_string()]);
    assert_eq!(target.queries, vec!["rust"]);
    assert_eq!(
        target.work_types,
        Some(vec![WorkType::Remote, WorkType::Hybrid]),
        "the bad entry is dropped, the valid ones kept in order"
    );
}

#[test]
fn work_types_absent_key_deserializes_to_none() {
    // Every autopilot on disk today has no `workTypes` key at all (the only
    // UI control that could set it was removed in PR #614 before this field
    // existed) — this is the common case, not an edge case.
    let raw = serde_json::json!({
        "boards": ["linkedin"],
        "query": "rust",
        "pages": 1,
    });
    let target: AutopilotTarget = serde_json::from_value(raw)
        .expect("a legacy record with no workTypes key must deserialize");
    assert_eq!(target.work_types, None);
}

#[test]
fn work_types_all_unrecognised_collapses_to_empty_vec_not_none() {
    // `Some(vec![])`, not `None` — the deserializer's job is only to drop bad
    // entries, not to decide "empty means no filter"; that collapse belongs to
    // `BoardSearchInput::work_type_spec`, the single seam every consumer reads.
    let raw = serde_json::json!({
        "boards": ["linkedin"],
        "query": "rust",
        "pages": 1,
        "workTypes": ["bogus", "also-bogus"],
    });
    let target: AutopilotTarget =
        serde_json::from_value(raw).expect("an all-unrecognised array must still deserialize");
    assert_eq!(target.work_types, Some(Vec::new()));
}

#[test]
fn work_types_roundtrips_through_serialize_deserialize() {
    let target = AutopilotTarget {
        work_types: Some(vec![WorkType::OnSite, WorkType::Hybrid]),
        top_n: default_top_n(),
        ..target_fixture()
    };
    let json = serde_json::to_value(&target).unwrap();
    assert_eq!(
        json.get("workTypes"),
        Some(&serde_json::json!(["on-site", "hybrid"])),
        "must serialize through the shared kebab-case WorkType vocabulary"
    );
    let back: AutopilotTarget = serde_json::from_value(json).unwrap();
    assert_eq!(
        back.work_types,
        Some(vec![WorkType::OnSite, WorkType::Hybrid])
    );
}

#[test]
fn test_autopilot_filter_serialization() {
    let filter = AutopilotFilter {
        min_match_score: 75.0,
        keywords: Some(vec!["rust".to_string(), "typescript".to_string()]),
        exclude_keywords: None,
    };
    let json = serde_json::to_string(&filter);
    assert!(json.is_ok());
}

// ── AutopilotTarget boards back-compat deserialization ────────────────────────

#[test]
fn target_deserializes_legacy_board_string() {
    // Old on-disk format: `"board": "linkedin"` (singular string field).
    // The `#[serde(alias = "board", deserialize_with = "string_or_vec")]` must
    // normalise this to `boards: vec!["linkedin"]`.
    let json = r#"{"board": "linkedin", "query": "rust", "pages": 2}"#;
    let target: AutopilotTarget =
        serde_json::from_str(json).expect("legacy format must deserialize");
    assert_eq!(target.boards, vec!["linkedin"]);
}

#[test]
fn target_deserializes_new_boards_array() {
    // New format: `"boards": ["linkedin","remotive"]`.
    let json = r#"{"boards": ["linkedin","remotive"], "query": "rust", "pages": 2}"#;
    let target: AutopilotTarget = serde_json::from_str(json).expect("new format must deserialize");
    assert_eq!(target.boards, vec!["linkedin", "remotive"]);
}

#[test]
fn target_round_trips_as_boards_array() {
    // Serializing always writes `boards` (the canonical field name), so a
    // re-loaded record uses the new format — no legacy drift.
    let target = AutopilotTarget {
        boards: vec!["linkedin".to_string(), "remotive".to_string()],
        pages: 2,
        ..target_fixture()
    };
    let serialized = serde_json::to_string(&target).unwrap();
    assert!(
        serialized.contains("\"boards\""),
        "must serialize as boards array"
    );
    assert!(
        !serialized.contains("\"board\""),
        "must not serialize as legacy singular"
    );

    let restored: AutopilotTarget = serde_json::from_str(&serialized).unwrap();
    assert_eq!(restored.boards, vec!["linkedin", "remotive"]);
}

// ── Multi-search: `queries` x `locations`, and the pre-multi-search shape ────

#[test]
fn legacy_single_query_location_and_country_fold_into_the_lists() {
    // Every record in an existing `autopilots.json` looks like this.
    let target: AutopilotTarget = serde_json::from_value(serde_json::json!({
        "boards": ["aggregator"], "query": "rust developer", "location": "London",
        "countryCode": "gb", "pages": 2, "topN": 3,
    }))
    .expect("a pre-multi-search record must still load");
    assert_eq!(target.queries, vec!["rust developer"]);
    assert_eq!(target.locations, vec![loc("London", Some("gb"))]);
}

#[test]
fn legacy_record_without_location_has_no_locations() {
    let target: AutopilotTarget = serde_json::from_value(serde_json::json!({
        "boards": ["aggregator"], "query": "rust", "pages": 2,
    }))
    .unwrap();
    assert!(target.locations.is_empty());
}

#[test]
fn legacy_record_without_a_country_code_loads_with_none() {
    let target: AutopilotTarget = serde_json::from_value(serde_json::json!({
        "boards": ["aggregator"], "query": "rust", "location": "London", "pages": 2,
    }))
    .unwrap();
    assert_eq!(target.locations, vec![loc("London", None)]);
}

#[test]
fn the_new_lists_win_over_stray_legacy_location_fields() {
    let target: AutopilotTarget = serde_json::from_value(serde_json::json!({
        "boards": ["linkedin"], "queries": ["rust", "go"], "pages": 1,
        "locations": [{"location": "Berlin", "countryCode": "de"}, {"location": "Munich"}],
        "location": "Hamburg",
    }))
    .unwrap();
    assert_eq!(target.queries, vec!["rust", "go"]);
    assert_eq!(
        target.locations,
        vec![loc("Berlin", Some("de")), loc("Munich", None)]
    );
}

#[test]
fn target_serializes_only_the_new_shape_and_round_trips() {
    let with_code = AutopilotTarget {
        queries: vec!["frontend engineer".into(), "ui engineer".into()],
        locations: vec![loc("Austin", Some("us")), loc("Remote", None)],
        ..target_fixture()
    };
    let json = serde_json::to_value(&with_code).unwrap();
    assert_eq!(
        json["queries"],
        serde_json::json!(["frontend engineer", "ui engineer"])
    );
    assert_eq!(
        json["locations"],
        serde_json::json!([{"location": "Austin", "countryCode": "us"}, {"location": "Remote"}])
    );
    for legacy in ["query", "location", "countryCode"] {
        assert!(json.get(legacy).is_none(), "{legacy} must not be written");
    }
    let back: AutopilotTarget = serde_json::from_value(json).unwrap();
    assert_eq!(back.queries, with_code.queries);
    assert_eq!(back.locations, with_code.locations);
}

#[test]
fn an_empty_locations_list_is_still_written() {
    // `AutopilotStore::update` replaces the target wholesale, but a reader merging
    // JSON must not mistake an absent key for "keep the old locations".
    let json = serde_json::to_value(target_fixture()).unwrap();
    assert_eq!(json["locations"], serde_json::json!([]));
}

#[test]
fn unknown_date_filter_is_dropped_not_a_failed_load() {
    // #1492: without `parse_date_filter_lenient` the stored value survives as `Some("past_week")`.
    let target: AutopilotTarget = serde_json::from_value(serde_json::json!({
        "boards": ["linkedin"], "query": "rust", "pages": 1, "dateFilter": "past_week",
    }))
    .expect("a bad dateFilter must not fail the whole target");
    assert_eq!(target.date_filter, None);
    assert_eq!(target.queries, vec!["rust"]);
    let ok: AutopilotTarget = serde_json::from_value(serde_json::json!({
        "boards": ["linkedin"], "query": "rust", "pages": 1, "dateFilter": "week",
    }))
    .unwrap();
    assert_eq!(ok.date_filter.as_deref(), Some("week"));
}

/// A non-string `dateFilter` must not fail the record (parse_records would drop the autopilot).
/// Mutation check: deserialize `raw` as `Option<String>` again and the `7` case errors.
#[test]
fn non_string_date_filter_is_dropped_not_a_failed_load() {
    for bad in [
        serde_json::json!(7),
        serde_json::json!(["week"]),
        serde_json::Value::Null,
    ] {
        let target: AutopilotTarget = serde_json::from_value(serde_json::json!({
            "boards": ["linkedin"], "query": "rust", "pages": 1, "dateFilter": bad,
        }))
        .unwrap_or_else(|e| panic!("{bad} must not fail the target: {e}"));
        assert_eq!(target.date_filter, None, "{bad}");
    }
}
