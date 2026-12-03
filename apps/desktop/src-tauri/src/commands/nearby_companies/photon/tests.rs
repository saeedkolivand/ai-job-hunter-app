use serde_json::json;

use super::*;

const BERLIN: (f64, f64) = (52.52, 13.405);

fn feature(osm_type: &str, id: i64, name: &str, lon: f64, lat: f64) -> Value {
    json!({"type":"Feature","properties":{"osm_type":osm_type,"osm_id":id,"osm_key":"office","osm_value":"it","name":name},
           "geometry":{"type":"Point","coordinates":[lon,lat]}})
}

fn real_feature() -> Value {
    json!({"type":"Feature","properties":{"osm_type":"N","osm_id":1816817736,"osm_key":"office","osm_value":"it","type":"house","housenumber":"42 44","name":"PSI Software AG","street":"Dircksenstraße","locality":"Spandauer Vorstadt","district":"Mitte","city":"Berlin","country":"Deutschland","postcode":"10178","countrycode":"DE"},"geometry":{"type":"Point","coordinates":[13.4057996,52.5236049]}})
}

#[test]
fn parse_maps_the_real_feature() {
    let rows = parse_photon(&json!({ "features": [real_feature()] }), BERLIN, 10.0);
    let r = &rows[0];
    assert_eq!(r.name, "PSI Software AG");
    assert_eq!(r.category, "office=it");
    assert_eq!(
        r.address.as_deref(),
        Some("Dircksenstraße 42 44, 10178 Berlin")
    );
    assert_eq!(
        (r.postcode.as_deref(), r.city.as_deref()),
        (Some("10178"), Some("Berlin"))
    );
    assert_eq!((r.lat, r.lon), (52.5236049, 13.4057996));
    assert_eq!(r.osm_url, "https://www.openstreetmap.org/node/1816817736");
    assert_eq!((&r.website, &r.email, &r.phone), (&None, &None, &None));
}

#[test]
fn parse_maps_way_and_relation_and_rejects_unknown_types() {
    let body = json!({ "features": [
        feature("W", 7, "Way Co", 13.406, 52.521),
        feature("R", 8, "Rel Co", 13.407, 52.522),
        feature("X", 9, "Bad Co", 13.408, 52.523),
    ]});
    let urls: Vec<_> = parse_photon(&body, BERLIN, 10.0)
        .into_iter()
        .map(|r| r.osm_url)
        .collect();
    assert_eq!(
        urls,
        [
            "https://www.openstreetmap.org/way/7",
            "https://www.openstreetmap.org/relation/8"
        ]
    );
}

#[test]
fn parse_filters_the_true_radius_dedupes_and_sorts_nearest_first() {
    let body = json!({ "features": [
        feature("N", 1, "Far", 13.405, 52.60),     // ~8.9 km
        feature("N", 4, "Mid", 13.405, 52.5250),
        feature("N", 2, "Near", 13.405, 52.5205),
        feature("N", 3, "NEAR", 13.4051, 52.5205), // same name + rounded cell
    ]});
    let names: Vec<_> = parse_photon(&body, BERLIN, 5.0)
        .into_iter()
        .map(|r| r.name)
        .collect();
    assert_eq!(names, ["Near", "Mid"]);
    assert!(parse_photon(&json!({}), BERLIN, 5.0).is_empty());
}

#[test]
fn url_rounds_the_center_widens_the_radius_and_lists_tags() {
    let u = build_url(
        "https://p/reverse",
        (52.123_456_7, 13.987_654_3),
        10_000,
        "software",
    );
    assert_eq!(
        u,
        "https://p/reverse?lat=52.123&lon=13.988&radius=10.15&limit=50&dedupe=0\
         &osm_tag=office:it&osm_tag=office:software&osm_tag=office:telecommunication"
    );
}

#[test]
fn url_uses_key_only_tags_for_wildcards() {
    let u = build_url("https://p/reverse", (0.0, 0.0), 1000, "manufacturing");
    assert!(u.ends_with("&osm_tag=industrial&osm_tag=craft"), "{u}");
    assert!(!u.contains('*'));
}

#[test]
fn every_overpass_failure_but_validation_falls_back() {
    assert!(should_fall_back(&AppError::RateLimited("x".into())));
    assert!(should_fall_back(&AppError::Timeout("x".into())));
    assert!(should_fall_back(&AppError::Network("x".into())));
    assert!(should_fall_back(&AppError::Config("x".into())));
    assert!(!should_fall_back(&AppError::Validation("x".into())));
}

#[test]
fn failure_description_carries_the_status_and_no_url() {
    let e = AppError::Network("OpenStreetMap service returned 403 Forbidden".into());
    let d = crate::commands::nearby_companies::search::describe(&e);
    assert!(
        d.starts_with("NETWORK ") && d.contains("403 Forbidden"),
        "{d}"
    );
    let leaky = AppError::Network("GET https://overpass-api.de/x?data=52.5,13.4 failed".into());
    assert!(!crate::commands::nearby_companies::search::describe(&leaky).contains("https://"));
}
