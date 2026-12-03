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
        verification: None,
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
        news: false,
    };
    let r = assemble(
        "acme.de",
        vec![page],
        vec![LookupWarning::new(W::PageFailed)],
        Some(Err(HunterError::QuotaReached)),
    );
    assert_eq!(r.contacts.len(), 1);
    assert_eq!(
        r.warnings,
        [
            LookupWarning::new(W::PageFailed),
            LookupWarning::new(W::RateLimited).source("Hunter")
        ]
    );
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

#[test]
fn warnings_are_capped_but_the_hunter_warning_survives() {
    let many: Vec<LookupWarning> = (0..50).map(|_| LookupWarning::new(W::PageFailed)).collect();
    let r = assemble("acme.de", vec![], many, Some(Err(HunterError::Forbidden)));
    assert_eq!(r.warnings.len(), MAX_WARNINGS);
    assert_eq!(
        r.warnings.last().unwrap(),
        &LookupWarning::new(W::AccessRefused).source("Hunter")
    );
    let r = assemble(
        "acme.de",
        vec![],
        (0..50).map(|_| LookupWarning::new(W::PageFailed)).collect(),
        None,
    );
    assert_eq!(r.warnings.len(), MAX_WARNINGS);
}

#[test]
fn hunter_contacts_are_merged_with_website_ones_and_keep_verification() {
    let page = Page {
        url: Url::parse("https://jobs.acme.de/kontakt").unwrap(),
        html: "<p>eva@acme.de</p>".into(),
        news: false,
    };
    let mut h = contact(
        ContactKind::Person,
        Some("Eva Berg"),
        Some("eva@acme.de"),
        ContactSource::Hunter,
    );
    h.verification = Some("accept_all".into());
    let r = assemble("jobs.acme.de", vec![page], vec![], Some(Ok(vec![h])));
    assert_eq!(
        r.contacts.len(),
        1,
        "parent-domain address accepted from a subdomain site"
    );
    assert_eq!(r.contacts[0].verification.as_deref(), Some("accept_all"));
    assert_eq!(r.contacts[0].kind, ContactKind::Person);
    let v = serde_json::to_value(&r.contacts[0]).unwrap();
    assert_eq!(v["verification"], "accept_all");
}

#[test]
fn only_useful_results_are_cacheable() {
    let empty = assemble(
        "acme.de",
        vec![],
        vec![LookupWarning::new(W::PageFailed)],
        None,
    );
    assert!(!cacheable(&empty));
    let page = Page {
        url: Url::parse("https://acme.de/").unwrap(),
        html: "<p>x</p>".into(),
        news: false,
    };
    assert!(cacheable(&assemble("acme.de", vec![page], vec![], None)));
}

#[tokio::test]
async fn invalid_url_is_a_warning_not_a_failure() {
    let r = lookup("not a url", "Acme", &Place::default()).await;
    assert_eq!(r.warnings, [LookupWarning::new(W::InvalidWebsite)]);
}

#[tokio::test]
async fn ssrf_target_comes_back_with_warnings_not_an_error() {
    let r = lookup("http://127.0.0.1/", "Acme", &Place::default()).await;
    assert!(r.contacts.is_empty() && !r.warnings.is_empty());
}

#[test]
fn cache_key_separates_root_vs_deep_links_and_cities() {
    let (root, deep) = (
        Url::parse("https://acme.de/").unwrap(),
        Url::parse("https://acme.de/team").unwrap(),
    );
    let berlin = Place::parse(Some("DE"), None, Some("Berlin"));
    let bonn = Place::parse(Some("DE"), None, Some("Bonn"));
    assert_ne!(
        cache_key(&root, "Acme", &berlin),
        cache_key(&deep, "Acme", &berlin)
    );
    assert_ne!(
        cache_key(&root, "Acme", &berlin),
        cache_key(&root, "Acme", &bonn)
    );
}
