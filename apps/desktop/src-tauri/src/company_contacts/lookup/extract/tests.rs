//! Fixtures in `fixtures/` are trimmed excerpts of REAL pages captured with
//! curl on 2026-12-01 (inovex + sipgate Impressum, Basecamp about page,
//! Fraunhofer Impressum). The JSON-LD blocks and the inline obfuscation
//! strings below are hand-written (no captured page had them).

use super::*;

const INOVEX: &str = include_str!("fixtures/inovex_impressum.html");
const SIPGATE: &str = include_str!("fixtures/sipgate_impressum.html");
const BASECAMP: &str = include_str!("fixtures/basecamp_about.html");
const FRAUNHOFER: &str = include_str!("fixtures/fraunhofer_impressum.html");

fn emails(x: &Extracted) -> Vec<&str> {
    x.contacts
        .iter()
        .filter_map(|c| c.email.as_deref())
        .collect()
}

#[test]
fn german_impressum_yields_the_inbox_and_ignores_social_titles() {
    let x = extract_page("https://www.inovex.de/de/impressum/", INOVEX, "inovex.de");
    assert_eq!(emails(&x), ["info@inovex.de"]);
    assert_eq!(x.contacts[0].kind, ContactKind::Inbox);
    assert_eq!(x.contacts[0].source, ContactSource::Website);
    assert_eq!(
        x.contacts[0].source_url,
        "https://www.inovex.de/de/impressum/"
    );
    assert!(x.text.contains("Geschäftsführer"));
}

#[test]
fn off_domain_addresses_are_dropped() {
    let x = extract_page("https://www.sipgate.de/impressum", SIPGATE, "sipgate.de");
    assert_eq!(emails(&x), ["info@sipgate.de"]);
    assert!(
        x.text.contains("schlichtungsstelle-tk@bnetza.de"),
        "still in the AI text"
    );
}

#[test]
fn english_page_dedupes_mailto_and_text_and_skips_org_jsonld_without_email() {
    let x = extract_page("https://basecamp.com/about", BASECAMP, "basecamp.com");
    assert_eq!(x.contacts.len(), 1);
    assert_eq!(x.contacts[0].email.as_deref(), Some("jason@basecamp.com"));
    assert_eq!(x.contacts[0].kind, ContactKind::Person);
}

#[test]
fn at_parenthesis_obfuscation_on_a_subdomain_of_the_site() {
    let x = extract_page(
        "https://www.fraunhofer.de/de/impressum.html",
        FRAUNHOFER,
        "fraunhofer.de",
    );
    assert_eq!(emails(&x), ["info@zv.fraunhofer.de"]);
}

#[test]
fn obfuscation_variants_and_image_false_positives() {
    let html = "<body><p>Mail: Anna.Schmidt [at] acme [dot] de</p><p>bob(at)acme.de</p>\
                <p>JOBS @ Acme.de</p><p>karriere{at}acme{dot}de</p>\
                <img alt='logo@2x.png'><p>logo@2x.png sprite@1x.webp</p></body>";
    let x = extract_page("https://acme.de/", html, "acme.de");
    let mut got = emails(&x);
    got.sort();
    assert_eq!(
        got,
        [
            "anna.schmidt@acme.de",
            "bob@acme.de",
            "jobs@acme.de",
            "karriere@acme.de"
        ]
    );
    let kind = |e: &str| {
        x.contacts
            .iter()
            .find(|c| c.email.as_deref() == Some(e))
            .unwrap()
            .kind
    };
    assert_eq!(kind("anna.schmidt@acme.de"), ContactKind::Person);
    assert_eq!(kind("jobs@acme.de"), ContactKind::Inbox);
    assert_eq!(kind("karriere@acme.de"), ContactKind::Inbox);
}

#[test]
fn mailto_with_query_and_encoded_at() {
    let html =
        r#"<a href="mailto:Hello%40acme.io?subject=Hi">x</a><a href="MAILTO:a@other.com">y</a>"#;
    let x = extract_page("https://www.acme.io/", html, "acme.io");
    assert_eq!(emails(&x), ["hello@acme.io"]);
}

#[test]
fn json_ld_person_founder_and_contact_point() {
    let html = r#"<script type="application/ld+json">{"@context":"https://schema.org","@graph":[
      {"@type":"Organization","name":"Acme","email":"mailto:Info@acme.de",
       "founder":{"@type":"Person","name":"Eva Berg","email":"eva@acme.de"},
       "employee":[{"@type":"Person","name":"Tom Roth","jobTitle":"Head of HR","email":"tom@evil.com"}],
       "contactPoint":{"@type":"ContactPoint","contactType":"recruiting","email":"jobs@acme.de"}}]}</script>
      <script type="application/ld+json">{ not json</script>"#;
    let x = extract_page("https://acme.de/team", html, "acme.de");
    let by_name = |n: &str| {
        x.contacts
            .iter()
            .find(|c| c.name.as_deref() == Some(n))
            .unwrap()
    };
    assert_eq!(by_name("Eva Berg").role.as_deref(), Some("Founder"));
    assert_eq!(by_name("Eva Berg").email.as_deref(), Some("eva@acme.de"));
    assert_eq!(by_name("Tom Roth").role.as_deref(), Some("Head of HR"));
    assert_eq!(
        by_name("Tom Roth").email,
        None,
        "off-domain email dropped, person kept"
    );
    let jobs = x
        .contacts
        .iter()
        .find(|c| c.email.as_deref() == Some("jobs@acme.de"))
        .unwrap();
    assert_eq!(
        (jobs.kind, jobs.role.as_deref()),
        (ContactKind::Inbox, Some("recruiting"))
    );
    assert!(emails(&x).contains(&"info@acme.de"));
}

#[test]
fn text_excludes_scripts_and_is_capped() {
    let html = format!(
        "<script>var secret=1;</script><p>{}</p>",
        "ä".repeat(PAGE_TEXT_CAP)
    );
    let x = extract_page("https://acme.de/", &html, "acme.de");
    assert!(!x.text.contains("secret"));
    assert!(x.text.len() <= PAGE_TEXT_CAP);
    assert!(x.text.starts_with('ä'));
}

#[test]
fn related_domain_rules() {
    assert!(related_domain("zv.fraunhofer.de", "fraunhofer.de"));
    assert!(related_domain("acme.com", "shop.acme.com"));
    assert!(!related_domain("evilacme.com", "acme.com"));
    assert!(!related_domain("acme.com.evil.io", "acme.com"));
    assert!(!related_domain("com", "acme.com"));
}

#[test]
fn contact_serialises_camel_case() {
    let x = extract_page("https://acme.de/", "<p>info@acme.de</p>", "acme.de");
    let v = serde_json::to_value(&x.contacts[0]).unwrap();
    assert_eq!(v["kind"], "inbox");
    assert_eq!(v["source"], "website");
    assert_eq!(v["sourceUrl"], "https://acme.de/");
    assert!(v["confidence"].is_null());
}
