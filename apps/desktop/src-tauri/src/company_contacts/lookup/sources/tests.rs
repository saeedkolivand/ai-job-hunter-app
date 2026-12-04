use super::*;

#[test]
fn normalises_legal_forms_and_punctuation() {
    for (a, b) in [
        ("ACME GmbH", "acme"),
        ("Acme GmbH & Co. KG", "Acme"),
        ("Acme S.A.R.L.", "acme"),
        ("Müller e.K.", "Müller"),
        ("Acme Ltd.", "ACME LIMITED"),
        ("Acme, Inc.", "acme"),
        ("Équipe-Logiciel SAS", "équipe logiciel"),
        ("Acme AS", "Acme ASA"),
    ] {
        assert!(names_match(a, b), "{a} ~ {b}");
    }
    assert!(!names_match("Acme", "Acme Labs"));
    assert!(!names_match("", ""), "an empty name never matches");
    assert_eq!(normalize_name("AG"), "ag", "a lone legal form is kept");
}

#[test]
fn place_parse_validates_and_clamps() {
    let p = Place::parse(Some(" fr "), Some("75 008"), Some(" Paris "));
    assert_eq!(
        p,
        Place {
            country: Some("FR".into()),
            postcode: Some("75 008".into()),
            city: Some("Paris".into())
        }
    );
    let bad = Place::parse(Some("FRA"), Some("1;DROP"), Some(&"x".repeat(81)));
    assert_eq!(bad, Place::default());
    assert_eq!(
        Place::parse(Some("1x"), Some(""), Some("a\nb")),
        Place::default()
    );
}

#[test]
fn place_matching_is_conservative() {
    let known = Place::parse(Some("GB"), Some("ec1a 1bb"), Some("London"));
    assert!(known.matches(Some("EC1A1BB"), None));
    assert!(known.matches(None, Some("london")));
    assert!(!known.matches(Some("SW1"), Some("Leeds")));
    assert!(!known.matches(None, None));
    assert!(
        !Place::default().matches(None, None),
        "a name alone does not confirm a register match"
    );
    assert!(!Place::default().matches(Some("EC1A1BB"), Some("London")));
}

#[tokio::test(start_paused = true)]
async fn a_hung_source_becomes_a_warning_not_a_failure() {
    let found = bounded("Slow", async {
        tokio::time::sleep(Duration::from_secs(600)).await;
        Found::default()
    })
    .await;
    assert!(found.contacts.is_empty());
    assert_eq!(
        found.warnings,
        [LookupWarning::new(W::SourceTimedOut).source("Slow")]
    );
}

#[tokio::test]
async fn sources_with_nothing_to_query_return_nothing_without_the_network() {
    // No country and an IP-literal host: neither a register nor Wikidata applies.
    let found = run_all("127.0.0.1", "Acme", &Place::default(), true).await;
    assert!(found.contacts.is_empty() && found.warnings.is_empty());
}

#[test]
fn failure_carries_source_and_status() {
    assert_eq!(
        failure("Wikidata", &FetchError::Status(503)),
        LookupWarning::new(W::SourceFailed)
            .source("Wikidata")
            .detail("HTTP 503")
    );
}

#[tokio::test]
async fn deep_links_and_empty_names_query_nothing() {
    // Offline-safe: a non-root website never reaches Wikidata, and a name that
    // normalises to nothing never reaches a register (FR would be queried).
    let fr = Place::parse(Some("FR"), None, None);
    let found = run_all("sap.com", " & . ", &fr, false).await;
    assert!(found.contacts.is_empty() && found.warnings.is_empty());
}

#[test]
fn person_text_is_cleaned_and_clamped() {
    let c = person(
        format!("Eva\u{202E} \u{200B}Berg{}", "x".repeat(200)),
        Some("Head\u{0007} of\n  HR".into()),
        ContactSource::Registry,
        "https://x.example/".into(),
    );
    let name = c.name.unwrap();
    assert!(name.starts_with("Eva Berg") && name.chars().count() == 80);
    assert_eq!(c.role.as_deref(), Some("Head of HR"));
    let blank = person(
        "A".into(),
        Some(" ".into()),
        ContactSource::Registry,
        String::new(),
    );
    assert_eq!(blank.role, None);
}

#[test]
fn a_timeout_is_a_timed_out_warning_not_a_failure() {
    assert_eq!(
        failure("Wikidata", &FetchError::Timeout),
        LookupWarning::new(W::SourceTimedOut).source("Wikidata")
    );
}

#[tokio::test]
async fn a_server_that_never_answers_is_classified_as_a_timeout() {
    // Loopback listener that accepts and stays silent: hermetic, no real network.
    let silent = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let url = format!("http://{}/", silent.local_addr().unwrap());
    let r = fetch_json_within::<serde_json::Value>(get(&url), Duration::from_millis(100)).await;
    assert_eq!(r, Err(FetchError::Timeout));
}
