//! Failure paths and input hygiene of the store.

use super::*;

fn broken_store() -> (TempDir, CompanyContactStore) {
    let (d, s) = open();
    s.save(&company("Acme", ""), &contact("Ann", "")).unwrap();
    s.conn
        .lock()
        .execute_batch("DROP TABLE contacts; DROP TABLE companies;")
        .unwrap();
    (d, s)
}

#[test]
fn clear_all_reports_a_failed_delete() {
    let (_d, s) = broken_store();
    assert!(s.clear_all().is_err(), "a reset must not claim success");
    // ...and the factory-reset trait surfaces it (so `failedStores` lists it).
    assert!(crate::data_store::Resettable::reset(&s).is_err());
}

#[test]
fn a_failed_read_exports_null_never_an_empty_list() {
    let (_d, s) = broken_store();
    assert!(s.try_export().is_err());
    assert_eq!(s.export(), serde_json::Value::Null);
    // And the importer rejects it instead of wiping real data.
    let (_d2, dst) = open();
    dst.save(&company("Keep", ""), &contact("Me", "")).unwrap();
    assert!(dst.import(&s.export()).is_err());
    assert_eq!(dst.list().unwrap().len(), 1);
}

#[test]
fn restore_merges_a_colliding_company_and_keeps_its_contacts() {
    let (_d, s) = open();
    let bundle = json!([
        { "company": { "id": 1, "name": "Acme", "website": "https://acme.example" },
          "contacts": [{ "id": 1, "companyId": 1, "name": "Ann", "email": "ann@acme.example", "source": "manual" }] },
        { "company": { "id": 2, "name": "ACME", "website": "https://acme.example" },
          "contacts": [{ "id": 2, "companyId": 2, "name": "Bob", "email": "bob@acme.example", "source": "manual" }] }
    ]);
    s.import(&bundle).unwrap();
    let list = s.list().unwrap();
    assert_eq!(list.len(), 1);
    assert_eq!(list[0].contacts.len(), 2, "no FK failure, no lost contact");
}

#[test]
fn restore_without_ids_attaches_contacts_to_their_own_company() {
    let (_d, s) = open();
    let bundle = json!([
        { "company": { "name": "Acme" },
          "contacts": [{ "name": "Ann", "source": "manual" }] },
        { "company": { "name": "Beta" },
          "contacts": [{ "name": "Bob", "source": "manual" }] },
        { "company": { "name": "  " }, "contacts": [{ "name": "Ghost", "source": "manual" }] }
    ]);
    s.import(&bundle).unwrap();
    let list = s.list().unwrap();
    assert_eq!(list.len(), 2, "the empty-named company is skipped");
    for row in &list {
        assert_eq!(row.contacts.len(), 1);
        assert_eq!(row.contacts[0].company_id, row.company.id);
        let expect = if row.company.name == "Acme" {
            "Ann"
        } else {
            "Bob"
        };
        assert_eq!(row.contacts[0].name, expect);
    }
}

#[test]
fn name_only_contacts_do_not_duplicate() {
    let (_d, s) = open();
    let a = s.save(&company("Acme", ""), &contact("Ann", "")).unwrap();
    let again = s.save(&company("Acme", ""), &contact("ANN", "")).unwrap();
    assert_eq!(a.id, again.id);
    let mut cto = contact("Ann", "");
    cto.role = "CEO".to_string();
    assert_ne!(s.save(&company("Acme", ""), &cto).unwrap().id, a.id);
    assert_eq!(s.list().unwrap()[0].contacts.len(), 2);
}

#[test]
fn urls_must_be_http_or_empty() {
    let (_d, s) = open();
    let mut c = company("Acme", "javascript:alert(1)");
    c.osm_url = "file:///etc/passwd".to_string();
    let mut k = contact("Ann", "");
    k.source_url = "data:text/html,x".to_string();
    s.save(&c, &k).unwrap();
    let row = &s.list().unwrap()[0];
    assert_eq!(row.company.website, "");
    assert_eq!(row.company.osm_url, "");
    assert_eq!(row.contacts[0].source_url, "");

    let ok = company("Beta", "https://beta.example");
    s.save(&ok, &contact("Bo", "")).unwrap();
    let beta = s
        .list()
        .unwrap()
        .into_iter()
        .find(|r| r.company.name == "Beta")
        .unwrap();
    assert_eq!(beta.company.website, "https://beta.example");
    assert_eq!(beta.company.osm_url, "https://www.openstreetmap.org/node/1");

    // Restore applies the same rule.
    let bundle = json!([{ "company": { "name": "Gamma", "website": "ftp://x", "osmUrl": "javascript:1" },
        "contacts": [{ "name": "G", "source": "manual", "sourceUrl": "ftp://y" }] }]);
    s.import(&bundle).unwrap();
    let g = &s.list().unwrap()[0];
    assert_eq!(
        (g.company.website.as_str(), g.company.osm_url.as_str()),
        ("", "")
    );
    assert_eq!(g.contacts[0].source_url, "");
}

#[test]
fn emails_with_injection_characters_are_rejected() {
    let (_d, s) = open();
    let acme = company("Acme", "");
    for email in [
        "a@b.de?bcc=x@y.de",
        "a@b.de&x=1",
        "<a@b.de>",
        "a\"@b.de",
        "a'@b.de",
        "a@b.de,c@d.de",
        "a@b.de;c@d.de",
        "a\t@b.de",
        "a\u{7}@b.de",
    ] {
        assert!(
            matches!(
                s.save(&acme, &contact("Ann", email)),
                Err(AppError::Validation(_))
            ),
            "{email:?}"
        );
    }
    assert!(s.list().unwrap().is_empty());
    assert!(
        !is_valid_email("ann.o'x@acme.example"),
        "apostrophe is rejected"
    );
    assert!(is_valid_email("ann+tag@acme.example"));
    assert!(
        !is_valid_email(
            "a@b.de
"
        ),
        "control characters are rejected"
    );
}

#[test]
fn every_declared_source_is_accepted_and_unknown_is_rejected() {
    let (_d, s) = open();
    for (i, src) in ["website", "hunter", "manual", "osm", "registry", "wikidata"]
        .iter()
        .enumerate()
    {
        let mut k = contact("Ann", &format!("a{i}@acme.example"));
        k.source = (*src).to_string();
        assert_eq!(s.save(&company("Acme", ""), &k).unwrap().source, *src);
    }
    let mut k = contact("Ann", "z@acme.example");
    k.source = "scraped".to_string();
    assert!(s.save(&company("Acme", ""), &k).is_err());
    // The table CHECK is the backstop behind the Rust list.
    let raw = s.conn.lock().execute(
        "INSERT INTO contacts (company_id, source, created_at) VALUES (1, 'scraped', 0)",
        [],
    );
    assert!(raw.is_err());
}

#[test]
fn an_over_limit_email_is_rejected_not_truncated() {
    let (_d, s) = open();
    let long = format!("{}@example.com", "a".repeat(190)); // 204 bytes
    assert!(matches!(
        s.save(&company("Acme", ""), &contact("Ann", &long)),
        Err(AppError::Validation(_))
    ));
    assert!(s.list().unwrap().is_empty());
    let ok = format!("{}@example.com", "a".repeat(180));
    assert_eq!(
        s.save(&company("Acme", ""), &contact("Ann", &ok))
            .unwrap()
            .email,
        ok
    );
    // Display text keeps its clamp.
    let name = "n".repeat(300);
    assert_eq!(
        s.save(&company("Acme", ""), &contact(&name, "z@acme.example"))
            .unwrap()
            .name
            .len(),
        200
    );
}
