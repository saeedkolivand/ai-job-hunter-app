//! `sap.json` is a REAL capture of `query.wikidata.org` for `sap.com` (2026-12-03):
//! one item with facts plus two bare items that share the website.

use super::*;

fn rows(json: &str) -> Response {
    serde_json::from_str(json).unwrap()
}

#[test]
fn maps_the_one_item_that_has_facts() {
    let (facts, warnings) = map(rows(include_str!("fixtures/sap.json")));
    let f = facts.unwrap();
    assert_eq!(f.item_url, "https://www.wikidata.org/wiki/Q552581");
    assert_eq!(f.founded_year, Some(1972));
    assert_eq!(f.employees, Some(106_043));
    assert_eq!(f.industries, ["software development", "software industry"]);
    assert_eq!(f.parent, None);
    assert!(warnings.is_empty());
}

#[test]
fn two_items_with_facts_are_ambiguous() {
    let json = r#"{"results":{"bindings":[
{"item":{"value":"http://www.wikidata.org/entity/Q1"},"employees":{"value":"10"}},
{"item":{"value":"http://www.wikidata.org/entity/Q2"},"employees":{"value":"20"}}]}}"#;
    let (facts, warnings) = map(rows(json));
    assert!(facts.is_none());
    assert_eq!(warnings.len(), 1);
}

#[test]
fn bare_items_and_empty_results_give_nothing() {
    let json =
        r#"{"results":{"bindings":[{"item":{"value":"http://www.wikidata.org/entity/Q1"}}]}}"#;
    assert_eq!(map(rows(json)), (None, Vec::new()));
    assert_eq!(
        map(rows(r#"{"results":{"bindings":[]}}"#)),
        (None, Vec::new())
    );
}

#[test]
fn unlabelled_parent_and_bad_numbers_are_dropped() {
    let json = r#"{"results":{"bindings":[
{"item":{"value":"http://www.wikidata.org/entity/Q1"},"inception":{"value":"-0500-01-01T00:00:00Z"},
 "employees":{"value":"-4"},"parentLabel":{"value":"Q99999"},"industryLabel":{"value":"Q5"}},
{"item":{"value":"http://www.wikidata.org/entity/Q1"},"employees":{"value":"1.0E5"},"parentLabel":{"value":"Acme Holding"}}]}}"#;
    let f = map(rows(json)).0.unwrap();
    assert_eq!(f.founded_year, None);
    assert_eq!(f.employees, Some(100_000));
    assert_eq!(f.parent.as_deref(), Some("Acme Holding"));
    assert!(f.industries.is_empty());
}

#[test]
fn the_query_only_interpolates_a_validated_domain() {
    let q = query("sap.com");
    assert!(q.contains("<https://www.sap.com/>") && q.contains("wdt:P1128"));
    assert!(
        q.contains("SELECT DISTINCT ?item") && q.contains("LIMIT 10 }"),
        "the item limit applies before the join"
    );
    assert!(safe_domain("sap.com\"} DROP").is_none());
}
