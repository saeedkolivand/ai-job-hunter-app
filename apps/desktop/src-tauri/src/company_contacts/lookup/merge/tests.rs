use super::*;
use crate::company_contacts::lookup::extract::ContactSource;

fn c(kind: ContactKind, name: Option<&str>, email: Option<&str>) -> LookupContact {
    LookupContact {
        kind,
        name: name.map(str::to_string),
        role: None,
        email: email.map(str::to_string),
        source: ContactSource::Website,
        source_url: "https://acme.de/".into(),
        confidence: None,
        verification: None,
    }
}

#[test]
fn name_match_with_a_different_email_registers_the_later_email() {
    let merged = merge(vec![
        c(ContactKind::Person, Some("Eva Berg"), Some("eva@acme.de")),
        c(
            ContactKind::Person,
            Some("eva berg"),
            Some("e.berg@acme.de"),
        ),
        c(ContactKind::Inbox, None, Some("e.berg@acme.de")),
    ]);
    assert_eq!(
        merged.len(),
        1,
        "a later carrier of the dropped email merges too"
    );
    assert_eq!(merged[0].email.as_deref(), Some("eva@acme.de"));
}

#[test]
fn named_source_promotes_an_unnamed_address_but_not_a_generic_mailbox() {
    let merged = merge(vec![
        c(ContactKind::Inbox, None, Some("eva@acme.de")),
        c(ContactKind::Person, Some("Eva Berg"), Some("eva@acme.de")),
        c(ContactKind::Inbox, None, Some("info@acme.de")),
        c(ContactKind::Person, Some("Ina Info"), Some("info@acme.de")),
    ]);
    let by = |e: &str| {
        merged
            .iter()
            .find(|m| m.email.as_deref() == Some(e))
            .unwrap()
    };
    assert_eq!(by("eva@acme.de").kind, ContactKind::Person);
    assert_eq!(by("info@acme.de").kind, ContactKind::Inbox);
    assert_eq!(by("info@acme.de").name.as_deref(), Some("Ina Info"));
}

#[test]
fn verification_fills_from_a_later_source() {
    let mut hunter = c(ContactKind::Person, Some("Eva Berg"), Some("eva@acme.de"));
    hunter.verification = Some("valid".into());
    let merged = merge(vec![
        c(ContactKind::Inbox, None, Some("eva@acme.de")),
        hunter,
    ]);
    assert_eq!(merged[0].verification.as_deref(), Some("valid"));
}

#[test]
fn verification_of_a_different_address_is_not_copied() {
    let mut hunter = c(
        ContactKind::Person,
        Some("eva berg"),
        Some("e.berg@acme.de"),
    );
    hunter.verification = Some("valid".into());
    let merged = merge(vec![
        c(ContactKind::Person, Some("Eva Berg"), Some("eva@acme.de")),
        hunter,
    ]);
    assert_eq!(merged[0].email.as_deref(), Some("eva@acme.de"));
    assert_eq!(merged[0].verification, None);
}

#[test]
fn merged_list_is_capped() {
    let many = (0..MAX_CONTACTS + 50)
        .map(|i| c(ContactKind::Inbox, None, Some(&format!("u{i}@acme.de"))))
        .collect();
    assert_eq!(merge(many).len(), MAX_CONTACTS);
}
