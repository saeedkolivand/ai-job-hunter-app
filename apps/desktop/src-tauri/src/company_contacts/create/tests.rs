use tempfile::TempDir;

use super::*;
use crate::company_contacts::SavedContact;

fn open() -> (TempDir, CompanyContactStore) {
    let dir = TempDir::new().unwrap();
    let store = CompanyContactStore::open(dir.path()).unwrap();
    (dir, store)
}

fn websites(s: &CompanyContactStore) -> Vec<(String, String)> {
    s.list()
        .unwrap()
        .into_iter()
        .map(|c| (c.company.name, c.company.website))
        .collect()
}

#[test]
fn creates_a_company_without_a_contact() {
    let (_d, s) = open();
    let id = s
        .create_company("Acme GmbH", "https://acme.example")
        .unwrap();
    let all = s.list().unwrap();
    assert_eq!(all.len(), 1);
    assert_eq!(all[0].company.id, id);
    assert!(all[0].contacts.is_empty());
}

#[test]
fn a_repeat_call_returns_the_same_id() {
    let (_d, s) = open();
    let a = s.create_company("Acme", "https://acme.example").unwrap();
    assert_eq!(s.create_company("Acme", "https://acme.example").unwrap(), a);
    assert_eq!(s.list().unwrap().len(), 1);
}

#[test]
fn another_spelling_or_another_subdomain_is_the_same_company() {
    let (_d, s) = open();
    let a = s
        .create_company("Acme GmbH", "https://acme.example")
        .unwrap();
    // Same normalized name, different website.
    assert_eq!(
        s.create_company("ACME", "https://acme-other.example")
            .unwrap(),
        a
    );
    // Different name, same registrable domain.
    assert_eq!(
        s.create_company("Totally Different", "https://www.acme.example")
            .unwrap(),
        a
    );
    assert_eq!(s.list().unwrap().len(), 1);
}

#[test]
fn a_match_without_a_website_receives_the_confirmed_one() {
    let (_d, s) = open();
    s.save(
        &Company {
            id: 0,
            name: "Acme".into(),
            website: String::new(),
            address: String::new(),
            lat: None,
            lon: None,
            category: String::new(),
            osm_url: String::new(),
            created_at: 0,
        },
        &SavedContact {
            id: 0,
            company_id: 0,
            name: "Jo".into(),
            role: String::new(),
            email: String::new(),
            source: "manual".into(),
            source_url: String::new(),
            notes: String::new(),
            created_at: 0,
        },
    )
    .unwrap();
    s.create_company("acme", "https://acme.example").unwrap();
    assert_eq!(
        websites(&s),
        [("Acme".into(), "https://acme.example".into())]
    );
}

#[test]
fn a_missing_or_non_http_website_or_a_blank_name_is_rejected() {
    let (_d, s) = open();
    for site in ["", "ftp://acme.example", "not a url"] {
        assert!(matches!(
            s.create_company("Acme", site),
            Err(AppError::Validation(_))
        ));
    }
    assert!(matches!(
        s.create_company("  ", "https://acme.example"),
        Err(AppError::Validation(_))
    ));
    assert!(s.list().unwrap().is_empty());
}

#[test]
fn a_blank_name_is_rejected_before_matching_an_existing_company() {
    let (_d, s) = open();
    s.create_company("Acme", "https://acme.example").unwrap();
    assert!(matches!(
        s.create_company("  ", "https://www.acme.example"),
        Err(AppError::Validation(_))
    ));
    assert_eq!(s.list().unwrap().len(), 1);
}
