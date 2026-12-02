//! The `SyncSection` view: natural-key ids, merge on receive, delete by key.

use super::*;
use crate::data_store::{composite_id, DataStore, SyncSection};

#[test]
fn records_are_keyed_by_the_natural_key_and_carry_no_local_ids() {
    let (_d, s) = open();
    s.save(&company("Zeta", ""), &contact("Z", "")).unwrap();
    s.save(
        &company("Acme GmbH", "https://acme.example"),
        &contact("Ann", "ann@acme.example"),
    )
    .unwrap();
    let recs = s.sync_records().unwrap();
    assert_eq!(recs.len(), 2);
    let acme = recs
        .iter()
        .find(|r| r.id == composite_id(&["acme gmbh", "https://acme.example"]))
        .expect("id is lower(name) + website");
    assert_eq!(acme.payload["company"]["id"], 0);
    assert_eq!(acme.payload["contacts"][0]["id"], 0);
    assert_eq!(acme.payload["contacts"][0]["companyId"], 0);
    assert_eq!(s.section(), "companyContacts");
    assert!(s.merges_received());
}

#[test]
fn two_devices_with_different_local_ids_converge_on_the_same_records() {
    let (_a, a) = open();
    let (_b, b) = open();
    // Different insertion order gives different INTEGER ids on each device.
    a.save(&company("One", ""), &contact("O", "")).unwrap();
    a.save(&company("Two", ""), &contact("T", "")).unwrap();
    b.save(&company("Two", ""), &contact("T", "")).unwrap();
    for r in a.sync_records().unwrap() {
        b.upsert_record(&r.id, &r.payload).unwrap();
    }
    let ids = |s: &CompanyContactStore| {
        let mut v: Vec<_> = s
            .sync_records()
            .unwrap()
            .into_iter()
            .map(|r| r.id)
            .collect();
        v.sort();
        v
    };
    assert_eq!(ids(&a), ids(&b));
    assert_eq!(b.list().unwrap().len(), 2, "Two merged, One added");
    assert_eq!(
        b.list()
            .unwrap()
            .iter()
            .map(|r| r.contacts.len())
            .sum::<usize>(),
        2
    );
}

#[test]
fn upsert_merges_contacts_by_email_or_name_and_role() {
    let (_d, s) = open();
    s.save(&company("Acme", ""), &contact("Ann", "ann@acme.example"))
        .unwrap();
    s.save(&company("Acme", ""), &contact("Nameonly", ""))
        .unwrap();
    let id = composite_id(&["acme", ""]);
    let payload = json!({ "company": { "name": "Acme" }, "contacts": [
        { "name": "Ann Other", "email": "ANN@acme.example", "source": "hunter" },
        { "name": "nameonly", "role": "CTO", "source": "manual" },
        { "name": "NAMEONLY", "role": "cto", "source": "manual" },
        { "name": "Bob", "email": "bob@acme.example", "source": "website" },
        { "name": "Bad", "email": "nope", "source": "website" }
    ]});
    s.upsert_record(&id, &payload).unwrap();
    s.upsert_record(&id, &payload).unwrap(); // idempotent
    let list = s.list().unwrap();
    assert_eq!(list.len(), 1);
    let names: Vec<_> = list[0].contacts.iter().map(|c| c.name.as_str()).collect();
    assert_eq!(names, ["Ann", "Nameonly", "Bob"]);
}

#[test]
fn delete_record_removes_the_company_and_absent_is_fine() {
    let (_d, s) = open();
    s.save(&company("Acme", ""), &contact("Ann", "")).unwrap();
    s.delete_record(&composite_id(&["nope", ""])).unwrap();
    assert_eq!(s.list().unwrap().len(), 1);
    s.delete_record(&composite_id(&["acme", ""])).unwrap();
    assert!(s.list().unwrap().is_empty());
    assert!(s.delete_record("not json").is_err());
}

fn push(from: &CompanyContactStore, to: &CompanyContactStore) {
    for r in from.sync_records().unwrap() {
        to.upsert_record(&r.id, &r.payload).unwrap();
    }
}

fn emails(s: &CompanyContactStore) -> Vec<String> {
    let mut v: Vec<_> = s.list().unwrap()[0]
        .contacts
        .iter()
        .map(|c| c.email.clone())
        .collect();
    v.sort();
    v
}

#[test]
fn a_received_record_updates_the_notes_of_a_matched_contact_but_a_merge_keeps_local() {
    let (_a, a) = open();
    let (_b, b) = open();
    let acme = company("Acme", "");
    a.save(&acme, &contact("Ann", "ann@acme.example")).unwrap();
    push(&a, &b);
    let id = a.list().unwrap()[0].contacts[0].id;
    a.update_notes(id, "called on friday").unwrap();
    // A record that lost the envelope order merges but must not clobber notes.
    b.update_notes(b.list().unwrap()[0].contacts[0].id, "local edit")
        .unwrap();
    for r in a.sync_records().unwrap() {
        b.merge_record(&r.id, &r.payload).unwrap();
    }
    assert_eq!(b.list().unwrap()[0].contacts[0].notes, "local edit");
    push(&a, &b); // a winning upsert applies the received notes
    assert_eq!(b.list().unwrap()[0].contacts[0].notes, "called on friday");
    // A local save of a duplicate still leaves the stored contact unchanged.
    let mut dup = contact("Ann", "ann@acme.example");
    dup.notes = "ignored".to_string();
    assert_eq!(b.save(&acme, &dup).unwrap().notes, "called on friday");
}

#[test]
fn a_deleted_contact_stays_deleted_and_a_concurrent_addition_survives() {
    let (_a, a) = open();
    let (_b, b) = open();
    let acme = company("Acme", "");
    a.save(&acme, &contact("Ann", "ann@acme.example")).unwrap();
    a.save(&acme, &contact("Bob", "bob@acme.example")).unwrap();
    push(&a, &b);
    let stale_b = b.sync_records().unwrap(); // B still holds Ann

    let ann = a.list().unwrap()[0]
        .contacts
        .iter()
        .find(|c| c.email == "ann@acme.example")
        .unwrap()
        .id;
    a.delete_contact(ann).unwrap();
    b.save(&acme, &contact("Cy", "cy@acme.example")).unwrap();

    push(&a, &b);
    push(&b, &a);
    let want = ["bob@acme.example", "cy@acme.example"];
    assert_eq!(emails(&a), want);
    assert_eq!(emails(&b), want);

    // A stale copy that still has Ann cannot bring her back.
    for r in stale_b {
        a.upsert_record(&r.id, &r.payload).unwrap();
    }
    assert_eq!(emails(&a), want);

    // Re-adding her locally afterwards is an explicit add and wins.
    a.save(&acme, &contact("Ann", "ann@acme.example")).unwrap();
    push(&a, &b);
    assert_eq!(emails(&b).len(), 3);

    // The tombstone goes with its company, and survives backup/restore.
    let (_c, c) = open();
    a.delete_contact(a.list().unwrap()[0].contacts[0].id)
        .unwrap();
    c.import(&a.export()).unwrap();
    assert_eq!(c.list().unwrap()[0].deleted_contacts.len(), 1);
    c.delete_company(c.list().unwrap()[0].company.id).unwrap();
    assert!(c.list().unwrap().is_empty());
}
