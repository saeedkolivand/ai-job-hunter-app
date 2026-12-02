//! `SAP` is a REAL capture of `query.wikidata.org` for `sap.com` (2026-12-02),
//! reduced to the value fields; the other bindings are hand-written variants.

use super::*;

fn rows(json: &str) -> Response {
    serde_json::from_str(json).unwrap()
}

const SAP: &str = r#"{"results":{"bindings":[{"prop":{"value":"http://www.wikidata.org/prop/direct/P169"},"item":{"value":"http://www.wikidata.org/entity/Q552581"},"personLabel":{"value":"Christian Klein"}}]}}"#;

#[test]
fn maps_the_ceo_with_a_wikidata_link() {
    let f = map(rows(SAP));
    let c = &f.contacts[0];
    assert_eq!(
        (c.name.as_deref(), c.role.as_deref()),
        (Some("Christian Klein"), Some("CEO"))
    );
    assert_eq!(c.source, ContactSource::Wikidata);
    assert_eq!(c.source_url, "https://www.wikidata.org/wiki/Q552581");
    assert!(f.warnings.is_empty());
}

#[test]
fn maps_all_three_roles_and_drops_unlabelled_people() {
    let f = map(rows(
        r#"{"results":{"bindings":[
{"prop":{"value":"http://www.wikidata.org/prop/direct/P1037"},"item":{"value":"http://www.wikidata.org/entity/Q1"},"personLabel":{"value":"A B"}},
{"prop":{"value":"http://www.wikidata.org/prop/direct/P488"},"item":{"value":"http://www.wikidata.org/entity/Q1"},"personLabel":{"value":"C D"}},
{"prop":{"value":"http://www.wikidata.org/prop/direct/P169"},"item":{"value":"http://www.wikidata.org/entity/Q1"},"personLabel":{"value":"Q99999"}}]}}"#,
    ));
    let roles: Vec<_> = f
        .contacts
        .iter()
        .map(|c| c.role.as_deref().unwrap())
        .collect();
    assert_eq!(roles, ["Director / manager", "Chairperson"]);
}

#[test]
fn several_items_are_ambiguous_and_none_is_silent() {
    let two = r#"{"results":{"bindings":[
{"prop":{"value":"http://www.wikidata.org/prop/direct/P169"},"item":{"value":"http://www.wikidata.org/entity/Q1"},"personLabel":{"value":"A B"}},
{"prop":{"value":"http://www.wikidata.org/prop/direct/P169"},"item":{"value":"http://www.wikidata.org/entity/Q2"},"personLabel":{"value":"C D"}}]}}"#;
    let f = map(rows(two));
    assert!(f.contacts.is_empty());
    assert_eq!(f.warnings, [ambiguous("Wikidata")]);
    let none = map(rows(r#"{"results":{"bindings":[]}}"#));
    assert!(none.contacts.is_empty() && none.warnings.is_empty());
}

#[test]
fn only_plain_hostnames_reach_the_query() {
    for bad in [
        "",
        "acme",
        "a b.com",
        "a\".com",
        "a{b}.com",
        "a>.com",
        "-a.com",
        ".com",
        "Acme.com",
        "a.com/x",
        "a.com\n}",
        "127.0.0.1",
    ] {
        assert_eq!(safe_domain(bad), None, "{bad:?}");
    }
    assert_eq!(safe_domain("sap.com"), Some("sap.com"));
    assert_eq!(safe_domain("my-co.co.uk"), Some("my-co.co.uk"));
}

#[test]
fn query_lists_scheme_www_and_slash_variants() {
    let q = sparql("sap.com");
    for u in [
        "<https://sap.com>",
        "<https://www.sap.com/>",
        "<http://sap.com/>",
        "<http://www.sap.com>",
    ] {
        assert!(q.contains(u), "{u}");
    }
    assert!(q.contains("wdt:P856") && q.contains("wdt:P169"));
}

#[test]
fn social_and_hosting_domains_are_never_asked() {
    for d in [
        "facebook.com",
        "linkedin.com",
        "x.com",
        "sites.google.com",
        "pizza.wixsite.com",
        "acme.github.io",
        "jimdofree.com",
        "foo.business.site",
        "m.facebook.com",
    ] {
        assert!(shared_host(d), "{d}");
    }
    for d in ["sap.com", "fox.com", "notfacebook.com", "wix.com"] {
        assert!(!shared_host(d), "{d}");
    }
}

#[tokio::test]
async fn a_shared_host_returns_nothing_without_a_request() {
    let f = lookup("facebook.com").await;
    assert!(f.contacts.is_empty() && f.warnings.is_empty());
}
