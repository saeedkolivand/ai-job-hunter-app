use serde_json::json;
use tempfile::TempDir;

use super::*;

mod hardening;
mod sync;

fn open() -> (TempDir, CompanyContactStore) {
    let dir = TempDir::new().unwrap();
    let store = CompanyContactStore::open(dir.path()).unwrap();
    (dir, store)
}

fn company(name: &str, website: &str) -> Company {
    Company {
        id: 0,
        name: name.to_string(),
        website: website.to_string(),
        address: "Brückenstraße 5A, 10179 Berlin".to_string(),
        lat: Some(52.51),
        lon: Some(13.41),
        category: "office=it".to_string(),
        osm_url: "https://www.openstreetmap.org/node/1".to_string(),
        created_at: 0,
    }
}

fn contact(name: &str, email: &str) -> SavedContact {
    SavedContact {
        id: 0,
        company_id: 0,
        name: name.to_string(),
        role: "CTO".to_string(),
        email: email.to_string(),
        source: "website".to_string(),
        source_url: "https://acme.example/impressum".to_string(),
        notes: String::new(),
        created_at: 0,
    }
}

#[test]
fn migration_is_idempotent_across_reopen() {
    let dir = TempDir::new().unwrap();
    let a = CompanyContactStore::open(dir.path()).unwrap();
    a.save(
        &company("Acme", "https://acme.example"),
        &contact("Ann", "ann@acme.example"),
    )
    .unwrap();
    drop(a);
    let b = CompanyContactStore::open(dir.path()).unwrap();
    assert_eq!(b.list().unwrap().len(), 1);
}

#[test]
fn second_contact_reuses_the_company() {
    let (_d, s) = open();
    let c1 = s
        .save(
            &company("Acme", "https://acme.example"),
            &contact("Ann", "ann@acme.example"),
        )
        .unwrap();
    // Same company, differently cased name.
    let c2 = s
        .save(
            &company("ACME", "https://acme.example"),
            &contact("Bob", "bob@acme.example"),
        )
        .unwrap();
    assert_eq!(c1.company_id, c2.company_id);
    let list = s.list().unwrap();
    assert_eq!(list.len(), 1);
    assert_eq!(list[0].contacts.len(), 2);
    // Another website is another company.
    s.save(
        &company("Acme", "https://acme.example/de"),
        &contact("Cy", ""),
    )
    .unwrap();
    assert_eq!(s.list().unwrap().len(), 2);
}

#[test]
fn duplicate_email_returns_the_existing_contact() {
    let (_d, s) = open();
    let first = s
        .save(&company("Acme", ""), &contact("Ann", "ann@acme.example"))
        .unwrap();
    let again = s
        .save(&company("Acme", ""), &contact("Ann B", "ANN@acme.example"))
        .unwrap();
    assert_eq!(first.id, again.id);
    assert_eq!(s.list().unwrap()[0].contacts.len(), 1);
    // Contacts without an email never collide.
    s.save(&company("Acme", ""), &contact("X", "")).unwrap();
    s.save(&company("Acme", ""), &contact("Y", "")).unwrap();
    assert_eq!(s.list().unwrap()[0].contacts.len(), 3);
}

#[test]
fn save_rejects_bad_input() {
    let (_d, s) = open();
    let acme = company("Acme", "");
    for email in ["nope", "a@b", "a b@c.de", "@c.de", "a@@c.de", "a@c."] {
        assert!(
            matches!(
                s.save(&acme, &contact("Ann", email)),
                Err(AppError::Validation(_))
            ),
            "{email}"
        );
    }
    assert!(
        s.save(&acme, &contact("", "")).is_err(),
        "needs a name or email"
    );
    assert!(s.save(&company("  ", ""), &contact("Ann", "")).is_err());
    let mut bad = contact("Ann", "");
    bad.source = "scraped".to_string();
    assert!(s.save(&acme, &bad).is_err());
    assert!(
        s.list().unwrap().is_empty(),
        "a rejected save leaves nothing behind"
    );
}

#[test]
fn fields_are_clamped_on_a_char_boundary() {
    let (_d, s) = open();
    let long = "é".repeat(300);
    let saved = s.save(&company(&long, ""), &contact(&long, "")).unwrap();
    assert!(saved.name.len() <= MAX_FIELD_BYTES);
    assert!(s.list().unwrap()[0].company.name.len() <= MAX_FIELD_BYTES);
}

#[test]
fn delete_contact_keeps_company_and_delete_company_cascades() {
    let (_d, s) = open();
    let a = s
        .save(&company("Acme", ""), &contact("Ann", "ann@acme.example"))
        .unwrap();
    s.save(&company("Acme", ""), &contact("Bob", "bob@acme.example"))
        .unwrap();
    s.delete_contact(a.id).unwrap();
    let list = s.list().unwrap();
    assert_eq!(list[0].contacts.len(), 1);

    s.delete_company(list[0].company.id).unwrap();
    assert!(s.list().unwrap().is_empty());
    let orphans: i64 = s
        .conn
        .lock()
        .query_row("SELECT COUNT(*) FROM contacts", [], |r| r.get(0))
        .unwrap();
    assert_eq!(orphans, 0, "contacts must cascade with their company");
}

#[test]
fn update_notes_persists_and_rejects_unknown_id() {
    let (_d, s) = open();
    let a = s.save(&company("Acme", ""), &contact("Ann", "")).unwrap();
    s.update_notes(a.id, "  call on Monday ").unwrap();
    assert_eq!(s.list().unwrap()[0].contacts[0].notes, "call on Monday");
    assert!(s.update_notes(9999, "x").is_err());
}

#[test]
fn backup_round_trip_preserves_ids_and_replaces_existing() {
    let (_d, src) = open();
    src.save(
        &company("Acme", "https://acme.example"),
        &contact("Ann", "ann@acme.example"),
    )
    .unwrap();
    src.save(&company("Beta", ""), &contact("Bob", "")).unwrap();
    assert_eq!(src.key(), "companyContacts");
    let bundle = src.export();

    let (_d2, dst) = open();
    dst.save(&company("Stale", ""), &contact("Old", ""))
        .unwrap();
    assert_eq!(dst.import(&bundle).unwrap(), 2);
    assert_eq!(dst.list().unwrap(), src.list().unwrap());
}

#[test]
fn import_rejects_malformed_bundle_without_clearing() {
    let (_d, s) = open();
    s.save(&company("Keep", ""), &contact("Me", "")).unwrap();
    assert!(s.import(&json!({ "not": "an array" })).is_err());
    assert!(s.import(&json!([{ "company": { "id": 1 } }])).is_err());
    assert_eq!(s.list().unwrap().len(), 1);
}

#[test]
fn import_skips_contacts_with_bad_email_or_source() {
    let (_d, s) = open();
    let bundle = json!([{
        "company": { "id": 1, "name": "Acme" },
        "contacts": [
            { "id": 1, "companyId": 1, "name": "Ok", "email": "ok@acme.example", "source": "manual" },
            { "id": 2, "companyId": 1, "name": "Bad", "email": "not-an-email", "source": "manual" },
            { "id": 3, "companyId": 1, "name": "Odd", "email": "", "source": "scraped" }
        ]
    }]);
    s.import(&bundle).unwrap();
    assert_eq!(s.list().unwrap()[0].contacts.len(), 1);
}

#[test]
fn clear_all_wipes_companies_and_contacts() {
    let (_d, s) = open();
    s.save(&company("Acme", ""), &contact("Ann", "")).unwrap();
    s.clear_all().unwrap();
    assert!(s.list().unwrap().is_empty());
}
