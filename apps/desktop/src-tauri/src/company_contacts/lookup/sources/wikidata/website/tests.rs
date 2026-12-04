//! `fixtures/typed_*.json` are REAL captures of the typed query on `query.wikidata.org`
//! (2026-12-03): `gitlab` is one item, `bosch` only a TV series, `spotify` two items on
//! one domain, `mercury` a name shared by unrelated items.

use super::*;

fn rows_of(json: &str) -> Response {
    serde_json::from_str(json).unwrap()
}

#[test]
fn an_exact_label_with_one_item_gives_its_official_site() {
    let (sites, warnings) = map(rows_of(include_str!("fixtures/typed_gitlab.json")));
    assert_eq!(sites, ["https://about.gitlab.com"]);
    assert!(warnings.is_empty());
}

#[test]
fn a_name_shared_by_several_items_is_ambiguous_and_gives_nothing() {
    let (sites, warnings) = map(rows_of(include_str!("fixtures/typed_mercury.json")));
    assert!(sites.is_empty());
    assert_eq!(warnings, [ambiguous("Wikidata")]);
}

#[test]
fn one_item_with_several_sites_keeps_one_per_domain_and_drops_social_pages() {
    let json = r#"{"results":{"bindings":[
{"item":{"value":"http://www.wikidata.org/entity/Q1"},"site":{"value":"https://www.acme.example/en"}},
{"item":{"value":"http://www.wikidata.org/entity/Q1"},"site":{"value":"https://shop.acme.example/"}},
{"item":{"value":"http://www.wikidata.org/entity/Q1"},"site":{"value":"https://acme.test/"}},
{"item":{"value":"http://www.wikidata.org/entity/Q1"},"site":{"value":"https://www.linkedin.com/company/acme"}},
{"item":{"value":"http://www.wikidata.org/entity/Q1"},"site":{"value":"ftp://acme.example/"}}]}}"#;
    let (sites, warnings) = map(rows_of(json));
    assert_eq!(sites, ["https://www.acme.example", "https://acme.test"]);
    assert!(warnings.is_empty());
}

#[test]
fn an_empty_result_gives_nothing() {
    assert_eq!(
        map(rows_of(r#"{"results":{"bindings":[]}}"#)),
        (Vec::new(), Vec::new())
    );
}

#[test]
fn the_name_is_escaped_and_unsafe_names_are_not_sent() {
    assert_eq!(literal(r#"  Ac"me\ "#).as_deref(), Some(r#"Ac\"me\\"#));
    assert!(query(&literal(r#"Ac"me"#).unwrap()).contains(r#""Ac\"me"@en"#));
    assert_eq!(literal(""), None);
    assert_eq!(literal("a\nb"), None);
    assert_eq!(literal(&"x".repeat(MAX_NAME_CHARS + 1)), None);
}

fn row(item: u32, site: &str) -> String {
    format!(
        r#"{{"item":{{"value":"http://www.wikidata.org/entity/Q{item}"}},"site":{{"value":"{site}"}}}}"#
    )
}

#[test]
fn ten_sites_on_one_item_do_not_hide_a_second_item() {
    let mut rows: Vec<String> = (0..10)
        .map(|i| row(1, &format!("https://s{i}.acme.example/")))
        .collect();
    rows.push(row(2, "https://other.example/"));
    let json = format!(r#"{{"results":{{"bindings":[{}]}}}}"#, rows.join(","));
    let (sites, warnings) = map(rows_of(&json));
    assert!(sites.is_empty());
    assert_eq!(warnings, [ambiguous("Wikidata")]);
}

#[test]
fn an_item_with_only_a_rejected_site_still_makes_the_name_ambiguous() {
    let json = format!(
        r#"{{"results":{{"bindings":[{},{}]}}}}"#,
        row(1, "https://acme.example/"),
        row(2, "ftp://other.example/")
    );
    let (sites, warnings) = map(rows_of(&json));
    assert!(sites.is_empty());
    assert_eq!(warnings, [ambiguous("Wikidata")]);
}

#[test]
fn the_query_leaves_room_for_many_sites_per_item() {
    let q = query("Acme");
    assert!(q.contains("\"Acme\"@en") && q.ends_with("LIMIT 50"));
}

#[test]
fn a_name_that_is_only_a_tv_series_gives_no_suggestion() {
    let (sites, warnings) = map(rows_of(include_str!("fixtures/typed_bosch.json")));
    assert!(sites.is_empty());
    assert!(warnings.is_empty(), "dropped, not ambiguous");
}

#[test]
fn two_items_on_one_domain_are_not_ambiguous() {
    let (sites, warnings) = map(rows_of(include_str!("fixtures/typed_spotify.json")));
    assert_eq!(sites, ["https://open.spotify.com"]);
    assert!(warnings.is_empty());
}

#[test]
fn an_item_without_types_is_kept() {
    let json = format!(
        r#"{{"results":{{"bindings":[{}]}}}}"#,
        row(1, "https://acme.example/")
    );
    assert_eq!(map(rows_of(&json)).0, ["https://acme.example"]);
}

#[test]
fn the_query_asks_for_types_in_one_grouped_call() {
    let q = query("Acme");
    assert!(q.contains("wdt:P31") && q.contains("GROUP BY ?item ?site"));
}

#[test]
fn a_saturated_response_is_ambiguous_because_another_item_may_be_cut_off() {
    let rows: Vec<String> = (0..ROW_LIMIT)
        .map(|i| row(1, &format!("https://site{i}.example/")))
        .collect();
    let json = format!(r#"{{"results":{{"bindings":[{}]}}}}"#, rows.join(","));
    assert_eq!(
        map(rows_of(&json)),
        (Vec::new(), vec![ambiguous("Wikidata")])
    );
}
