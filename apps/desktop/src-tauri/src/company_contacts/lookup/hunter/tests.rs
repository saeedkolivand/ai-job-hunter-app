//! `HUNTER_BODY` is HAND-WRITTEN to the shape of Hunter's documented
//! `domain-search` response; it was NOT captured from the live API (needs a key).

use super::*;

const HUNTER_BODY: &str = r#"{"data":{"domain":"acme.de","emails":[
  {"value":"Eva.Berg@acme.de","type":"personal","confidence":94,"first_name":"Eva","last_name":"Berg",
   "position":"Head of HR","department":"hr","sources":[{"domain":"acme.de","uri":"https://acme.de/team","extracted_on":"2024-01-01"}]},
  {"value":"jobs@acme.de","type":"generic","confidence":150,"first_name":null,"last_name":null,"position":null,"sources":[]},
  {"value":"","first_name":"No","last_name":"Address"},
  {"value":"cto@acme.de","first_name":"Tom","last_name":null,"position":"CTO","confidence":71,"sources":[]}
 ]},"meta":{"results":4}}"#;

#[test]
fn maps_documented_response() {
    let got = parse_body(HUNTER_BODY.as_bytes(), "acme.de").unwrap();
    assert_eq!(got.len(), 3, "entry without an address is dropped");
    let eva = &got[0];
    assert_eq!(eva.kind, ContactKind::Person);
    assert_eq!(eva.name.as_deref(), Some("Eva Berg"));
    assert_eq!(eva.role.as_deref(), Some("Head of HR"));
    assert_eq!(eva.email.as_deref(), Some("eva.berg@acme.de"));
    assert_eq!(eva.source, ContactSource::Hunter);
    assert_eq!(eva.source_url, "https://acme.de/team");
    assert_eq!(eva.confidence, Some(94));
    let generic = &got[1];
    assert_eq!(
        (generic.kind, generic.name.as_deref()),
        (ContactKind::Inbox, None)
    );
    assert_eq!(
        generic.source_url, "https://hunter.io/search/acme.de",
        "falls back when no source"
    );
    assert_eq!(generic.confidence, Some(100), "clamped");
    assert_eq!(got[2].name.as_deref(), Some("Tom"));
}

#[test]
fn missing_data_is_empty_and_garbage_is_an_error() {
    assert!(parse_body(br#"{"errors":[{"id":"x"}]}"#, "acme.de")
        .unwrap()
        .is_empty());
    assert!(matches!(
        parse_body(b"<html>", "acme.de"),
        Err(HunterError::Other(_))
    ));
}

#[test]
fn error_messages_are_user_facing() {
    assert_eq!(HunterError::InvalidKey.to_string(), "Hunter key invalid");
    assert_eq!(
        HunterError::QuotaReached.to_string(),
        "Hunter quota reached"
    );
}
