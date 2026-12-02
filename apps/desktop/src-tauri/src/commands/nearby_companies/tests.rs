use serde_json::{json, Value};

use super::*;

const BERLIN: (f64, f64) = (52.52, 13.405);
const RADIUS_KM: f64 = 50.0;

pub(super) mod wire;

/// A real Overpass response (Berlin Mitte, 1500 m, `office=it`), trimmed to 15 elements.
fn fixture() -> Value {
    serde_json::from_str(include_str!("overpass_berlin_software.json")).unwrap()
}

fn node(name: &str, tags: Value, lat: f64, lon: f64) -> Value {
    let mut t = tags;
    t["name"] = json!(name);
    json!({ "type": "node", "id": 1, "lat": lat, "lon": lon, "tags": t })
}

#[test]
fn build_query_concrete_category_uses_exact_values() {
    let q = build_query(52.52, 13.405, 1500, "software");
    assert!(q.starts_with("[out:json][timeout:25];("));
    assert!(q.ends_with(");out center 1000;"));
    assert!(q.contains("nwr[\"office\"=\"it\"][\"name\"](around:1650,52.520,13.405);"));
    assert!(q.contains("[\"office\"=\"telecommunication\"]"));
    assert!(!q.contains("craft"));
}

#[test]
fn build_query_wildcard_uses_key_only_form() {
    let q = build_query(0.0, 0.0, 1000, "manufacturing");
    assert!(q.contains("nwr[\"industrial\"][\"name\"]"));
    assert!(q.contains("nwr[\"craft\"][\"name\"]"));
    assert!(!q.contains("\"*\""));
}

#[test]
fn any_category_is_the_union_of_all_rows() {
    let q = build_query(0.0, 0.0, 1000, "any");
    assert!(q.contains("[\"office\"=\"company\"]"));
    assert!(q.contains("[\"office\"=\"it\"]"));
    assert!(q.contains("[\"healthcare\"]"));
    assert!(q.contains("[\"industrial\"=\"warehouse\"]"));
}

#[test]
fn parse_real_response_maps_sorts_and_labels() {
    let rows = parse(&fixture(), BERLIN, "software", RADIUS_KM);
    assert_eq!(rows.len(), 15);
    assert!(rows
        .windows(2)
        .all(|w| w[0].distance_km <= w[1].distance_km));
    assert!(rows.iter().all(|r| r.category == "office=it"));
    assert!(rows.iter().all(|r| r.distance_km < 2.5));

    let endocode = rows.iter().find(|r| r.name == "Endocode AG").unwrap();
    assert_eq!(
        endocode.address.as_deref(),
        Some("Brückenstraße 5A, 10179 Berlin")
    );
    assert_eq!(endocode.postcode.as_deref(), Some("10179"));
    assert_eq!(endocode.city.as_deref(), Some("Berlin"));
    assert_eq!(endocode.website.as_deref(), Some("https://endocode.com/"));
    assert_eq!(
        endocode.osm_url,
        "https://www.openstreetmap.org/node/1552576975"
    );

    // A way carries its position in `center`.
    let ibm = rows.iter().find(|r| r.name == "IBM iX Berlin").unwrap();
    assert_eq!((ibm.lat, ibm.lon), (52.5282327, 13.3875795));
    assert_eq!(ibm.osm_url, "https://www.openstreetmap.org/way/99480609");

    let nand = rows.iter().find(|r| r.name == "Studio NAND").unwrap();
    assert_eq!(nand.address, None);
    assert_eq!(
        (nand.postcode.as_deref(), nand.city.as_deref()),
        (None, None)
    );
    let inkitt = rows.iter().find(|r| r.name == "Inkitt").unwrap();
    assert_eq!(inkitt.website, None);
}

#[test]
fn parse_wire_shape_is_camel_case_and_omits_absent_fields() {
    let rows = parse(&fixture(), BERLIN, "software", RADIUS_KM);
    let v = serde_json::to_value(rows.iter().find(|r| r.name == "Studio NAND").unwrap()).unwrap();
    assert!(v.get("distanceKm").is_some());
    assert!(v.get("osmUrl").is_some());
    assert!(v.get("address").is_none());
}

#[test]
fn parse_dedupes_by_name_and_rounded_coords() {
    let tags = json!({ "office": "it" });
    let body = json!({ "elements": [
        node("Acme", tags.clone(), 52.5201, 13.4051),
        node("ACME", tags.clone(), 52.5202, 13.4049), // same rounded spot, case differs
        node("Acme", tags.clone(), 52.6000, 13.4051), // same name, elsewhere: kept
    ]});
    assert_eq!(parse(&body, BERLIN, "software", RADIUS_KM).len(), 2);
}

#[test]
fn parse_outside_row_does_not_hide_an_inside_duplicate() {
    let tags = json!({ "office": "it" });
    // ~1.01 km then ~0.99 km north of the origin; both round to different cells.
    let body = json!({ "elements": [
        node("Acme", tags.clone(), 0.0091, 0.0),
        node("Acme", tags, 0.0089, 0.0),
    ]});
    let rows = parse(&body, (0.0, 0.0), "software", 1.0);
    assert_eq!(rows.len(), 1);
    assert!(rows[0].distance_km < 1.0);
}

#[test]
fn parse_drops_an_over_limit_email_instead_of_cutting_it() {
    let local = "a".repeat(190);
    let long = format!("{local}@example.com"); // 204 bytes, otherwise valid
    let ok = format!("{}@example.com", "a".repeat(180));
    let body = json!({ "elements": [
        node("Long", json!({ "office": "it", "email": long }), 52.5201, 13.4051),
        node("Ok", json!({ "office": "it", "email": ok.clone() }), 52.5202, 13.4052),
    ]});
    let rows = parse(&body, BERLIN, "software", RADIUS_KM);
    let by = |n: &str| rows.iter().find(|r| r.name == n).unwrap();
    assert_eq!(by("Long").email, None);
    assert_eq!(by("Ok").email.as_deref(), Some(ok.as_str()));
}

#[test]
fn parse_website_requires_http_scheme() {
    let body = json!({ "elements": [
        node("A", json!({ "office": "it", "website": "javascript:alert(1)" }), 52.5, 13.4),
        node("B", json!({ "office": "it", "website": "ftp://b.example", "contact:website": "https://b.example" }), 52.6, 13.4),
        node("C", json!({ "office": "it", "website": "example.com" }), 52.7, 13.4),
    ]});
    let rows = parse(&body, BERLIN, "software", RADIUS_KM);
    let site = |n: &str| rows.iter().find(|r| r.name == n).unwrap().website.clone();
    assert_eq!(site("A"), None);
    assert_eq!(site("B").as_deref(), Some("https://b.example"));
    assert_eq!(site("C"), None);
}

#[test]
fn parse_skips_unnamed_unlabelled_and_positionless_elements() {
    let body = json!({ "elements": [
        { "type": "node", "id": 1, "lat": 1.0, "lon": 1.0, "tags": { "office": "it" } },
        node("NoMatch", json!({ "shop": "bakery" }), 52.5, 13.4),
        { "type": "way", "id": 2, "tags": { "name": "NoCenter", "office": "it" } },
    ]});
    assert!(parse(&body, BERLIN, "software", RADIUS_KM).is_empty());
    assert!(parse(&json!({}), BERLIN, "software", RADIUS_KM).is_empty());
}

#[test]
fn parse_wildcard_category_label_carries_the_actual_value() {
    let body = json!({ "elements": [node("Smith", json!({ "craft": "carpenter" }), 52.5, 13.4)] });
    assert_eq!(
        parse(&body, BERLIN, "manufacturing", RADIUS_KM)[0].category,
        "craft=carpenter"
    );
}

#[test]
fn haversine_berlin_munich() {
    let d = haversine_km((52.52, 13.405), (48.1351, 11.582));
    assert!((d - 504.0).abs() < 2.0, "got {d}");
    assert_eq!(haversine_km(BERLIN, BERLIN), 0.0);
}

#[test]
fn validate_clamps_radius() {
    assert_eq!(validate(52.5, 13.4, 0.1, "any").unwrap(), 1_000);
    assert_eq!(validate(52.5, 13.4, 10.0, "any").unwrap(), 10_000);
    assert_eq!(validate(52.5, 13.4, 500.0, "any").unwrap(), 50_000);
}

#[test]
fn validate_rejects_bad_input() {
    for (lat, lon, r) in [
        (f64::NAN, 13.4, 5.0),
        (52.5, f64::INFINITY, 5.0),
        (52.5, 13.4, f64::NAN),
        (91.0, 13.4, 5.0),
        (52.5, -181.0, 5.0),
    ] {
        assert!(matches!(
            validate(lat, lon, r, "any"),
            Err(AppError::Validation(_))
        ));
    }
    assert!(matches!(
        validate(52.5, 13.4, 5.0, "bakeries"),
        Err(AppError::Validation(_))
    ));
}

#[test]
fn overload_statuses_map_to_the_busy_error() {
    for code in [429, 502, 504] {
        let status = reqwest::StatusCode::from_u16(code).unwrap();
        assert!(matches!(status_error(status), AppError::RateLimited(m) if m.contains("busy")));
    }
    assert!(matches!(
        status_error(reqwest::StatusCode::INTERNAL_SERVER_ERROR),
        AppError::Network(_)
    ));
}
