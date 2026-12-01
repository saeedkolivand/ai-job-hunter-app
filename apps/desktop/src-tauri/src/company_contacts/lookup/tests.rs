use super::*;
use crate::company_contacts::lookup::crawl::Page;
use crate::company_contacts::lookup::hunter::HunterError;

fn contact(
    kind: ContactKind,
    name: Option<&str>,
    email: Option<&str>,
    source: ContactSource,
) -> LookupContact {
    LookupContact {
        kind,
        name: name.map(str::to_string),
        role: None,
        email: email.map(str::to_string),
        source,
        source_url: "https://acme.de/".into(),
        confidence: None,
    }
}

#[test]
fn merge_dedupes_by_email_then_name_and_puts_persons_first() {
    let web = ContactSource::Website;
    let mut hunter_dup = contact(
        ContactKind::Person,
        Some("Eva Berg"),
        Some("eva@acme.de"),
        ContactSource::Hunter,
    );
    hunter_dup.role = Some("HR".into());
    hunter_dup.confidence = Some(90);
    let merged = merge(vec![
        contact(ContactKind::Inbox, None, Some("info@acme.de"), web),
        contact(ContactKind::Person, None, Some("eva@acme.de"), web),
        hunter_dup,
        contact(
            ContactKind::Person,
            Some("EVA BERG"),
            None,
            ContactSource::Hunter,
        ),
        contact(ContactKind::Inbox, None, Some("info@acme.de"), web),
    ]);
    assert_eq!(merged.len(), 2);
    let eva = &merged[0];
    assert_eq!(eva.email.as_deref(), Some("eva@acme.de"));
    assert_eq!(eva.source, web, "first occurrence wins the source");
    assert_eq!(
        eva.name.as_deref(),
        Some("Eva Berg"),
        "later duplicate fills the name"
    );
    assert_eq!(
        (eva.role.as_deref(), eva.confidence),
        (Some("HR"), Some(90))
    );
    assert_eq!(merged[1].email.as_deref(), Some("info@acme.de"));
}

#[test]
fn hunter_failure_becomes_a_warning_and_website_results_survive() {
    let page = Page {
        url: Url::parse("https://acme.de/impressum").unwrap(),
        html: "<p>Kontakt: kontakt@acme.de</p>".into(),
    };
    let r = assemble(
        "acme.de",
        vec![page],
        vec!["x".into()],
        Some(Err(HunterError::QuotaReached)),
    );
    assert_eq!(r.contacts.len(), 1);
    assert_eq!(r.warnings, ["x", "Hunter quota reached"]);
    assert_eq!(r.pages_visited, ["https://acme.de/impressum"]);
    assert_eq!(r.page_texts.len(), 1);
}

#[test]
fn page_text_is_not_serialised() {
    let r = assemble("acme.de", vec![], vec![], None);
    let v = serde_json::to_value(&r).unwrap();
    assert!(v.get("pageTexts").is_none() && v.get("page_texts").is_none());
    assert!(v["pagesVisited"].is_array() && v["warnings"].is_array());
}
