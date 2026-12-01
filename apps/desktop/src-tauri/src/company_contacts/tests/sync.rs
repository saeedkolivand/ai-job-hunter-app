//! The `SyncSection` view: natural-key ids, merge on receive, delete by key.

use super::*;
use crate::data_store::{composite_id, SyncSection};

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
