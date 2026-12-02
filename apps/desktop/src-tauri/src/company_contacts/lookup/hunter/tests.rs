//! `HUNTER_BODY` is HAND-WRITTEN to the shape of Hunter's OpenAPI `domain-search`
//! response (hunter.io/openapi.json, 2026-12-01); it was NOT captured from the
//! live API (needs a key).

use super::*;

const HUNTER_BODY: &str = r#"{"data":{"domain":"acme.de","emails":[
  {"value":"Eva.Berg@acme.de","type":"personal","provenance":"found","confidence":94,"first_name":"Eva","last_name":"Berg",
   "position":"Head of HR","department":"hr","verification":{"status":"valid","date":"2026-01-01"},
   "sources":[{"domain":"acme.de","uri":"javascript:alert(1)"},{"domain":"acme.de","uri":"https://acme.de/team","extracted_on":"2024-01-01"}]},
  {"value":"jobs@acme.de","type":"generic","confidence":150,"first_name":null,"last_name":null,"position":null,
   "verification":{"status":"accept_all"},"sources":[]},
  {"value":"","first_name":"No","last_name":"Address"},
  {"value":"cto@acme.de","first_name":"Tom","last_name":null,"position":"CTO","confidence":71,
   "verification":{"status":null},"sources":[{"uri":"ftp://acme.de/x"},{"uri":"not a url"}]},
  {"value":"info@acme.de","first_name":"Ina","last_name":"Info","sources":[]}
 ]},"meta":{"results":5}}"#;

#[test]
fn maps_documented_response() {
    let got = parse_body(HUNTER_BODY.as_bytes(), "acme.de").unwrap();
    assert_eq!(got.len(), 4, "entry without an address is dropped");
    let eva = &got[0];
    assert_eq!(eva.kind, ContactKind::Person);
    assert_eq!(eva.name.as_deref(), Some("Eva Berg"));
    assert_eq!(eva.role.as_deref(), Some("Head of HR"));
    assert_eq!(eva.email.as_deref(), Some("eva.berg@acme.de"));
    assert_eq!(eva.source, ContactSource::Hunter);
    assert_eq!(
        eva.source_url, "https://acme.de/team",
        "non-http(s) source skipped"
    );
    assert_eq!(eva.confidence, Some(94));
    assert_eq!(eva.verification.as_deref(), Some("valid"));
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
    assert_eq!(generic.verification.as_deref(), Some("accept_all"));
    let tom = &got[2];
    assert_eq!(tom.name.as_deref(), Some("Tom"));
    assert_eq!(tom.verification, None);
    assert_eq!(
        tom.source_url, "https://hunter.io/search/acme.de",
        "ftp / garbage uris fall back"
    );
    assert_eq!(
        got[3].kind,
        ContactKind::Inbox,
        "a generic mailbox stays an inbox even with a name"
    );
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
    assert_eq!(
        HunterError::Forbidden.to_string(),
        "Hunter refused the request: check your Hunter account (free plans with a disposable sign-up email are blocked)"
    );
}

#[test]
fn status_codes_map_to_typed_errors_and_redirects_fail() {
    assert!(check_status(200).is_ok());
    assert!(matches!(check_status(401), Err(HunterError::InvalidKey)));
    assert!(matches!(check_status(403), Err(HunterError::Forbidden)));
    assert!(matches!(check_status(429), Err(HunterError::QuotaReached)));
    for s in [301, 302, 307, 308, 400, 500] {
        assert!(
            matches!(check_status(s), Err(HunterError::Other(m)) if m == format!("HTTP {s}")),
            "{s}"
        );
    }
}

#[test]
fn request_asks_for_found_emails_only_and_hides_the_key() {
    let client = crate::net::http::shared();
    let req = build_request(&client, "acme.de", "sekret").unwrap();
    let pairs: Vec<(String, String)> = req
        .url()
        .query_pairs()
        .map(|(k, v)| (k.into_owned(), v.into_owned()))
        .collect();
    let get = |k: &str| pairs.iter().find(|(n, _)| n == k).map(|(_, v)| v.as_str());
    assert_eq!(get("provenance"), Some("found"));
    assert_eq!(
        get("source_type"),
        None,
        "deprecated param must not be sent"
    );
    assert_eq!(get("department"), Some("hr,executive,management"));
    assert_eq!(get("limit"), Some("10"));
    assert_eq!(get("domain"), Some("acme.de"));
    assert!(
        !req.url().as_str().contains("sekret"),
        "key never in the URL"
    );
    let header = req.headers().get("X-API-KEY").unwrap();
    assert!(header.is_sensitive());
    assert_eq!(header.to_str().unwrap(), "sekret");
}

#[test]
fn a_key_that_is_not_a_valid_header_is_an_invalid_key() {
    let client = crate::net::http::shared();
    assert!(matches!(
        build_request(&client, "acme.de", "bad\nkey"),
        Err(HunterError::InvalidKey)
    ));
}

#[tokio::test]
async fn hunter_client_never_follows_a_redirect() {
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    use tokio::net::TcpListener;

    let target = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let origin = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let location = format!("http://{}/stolen", target.local_addr().unwrap());
    let url = format!("http://{}/", origin.local_addr().unwrap());
    tokio::spawn(async move {
        let (mut sock, _) = origin.accept().await.unwrap();
        let mut buf = [0u8; 1024];
        let _ = sock.read(&mut buf).await;
        let reply = format!(
            "HTTP/1.1 302 Found
Location: {location}
Content-Length: 0

"
        );
        sock.write_all(reply.as_bytes()).await.unwrap();
    });
    let client = CLIENT.as_ref().expect("client builds");
    let resp = client
        .get(&url)
        .header("X-API-KEY", "k")
        .send()
        .await
        .unwrap();
    assert_eq!(resp.status().as_u16(), 302, "3xx surfaced, not followed");
    let second = tokio::time::timeout(Duration::from_millis(300), target.accept()).await;
    assert!(second.is_err(), "redirect target must never be contacted");
}
