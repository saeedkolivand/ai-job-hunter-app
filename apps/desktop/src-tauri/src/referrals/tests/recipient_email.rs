use super::*;

// ── recipient_email ───────────────────────────────────────────────────────────

#[test]
fn recipient_email_round_trips_through_save_export_import_and_sync() {
    let dir = TempDir::new().unwrap();
    let store = ReferralStore::open(dir.path()).unwrap();
    let mut rec = make_contact("ref-1", "");
    rec.recipient_email = "jane@acme.com".into();
    assert_eq!(store.save(&rec).unwrap().recipient_email, "jane@acme.com");

    let dst_dir = TempDir::new().unwrap();
    let dst = ReferralStore::open(dst_dir.path()).unwrap();
    dst.import(&store.export()).unwrap();
    assert_eq!(dst.list()[0].recipient_email, "jane@acme.com");

    let sync_dir = TempDir::new().unwrap();
    let synced = ReferralStore::open(sync_dir.path()).unwrap();
    let payload = serde_json::to_value(&rec).unwrap();
    assert_eq!(payload["recipientEmail"], "jane@acme.com");
    crate::data_store::SyncSection::upsert_record(&synced, "ref-1", &payload).unwrap();
    assert_eq!(synced.list()[0].recipient_email, "jane@acme.com");
}

#[test]
fn payload_without_recipient_email_reads_empty() {
    let payload = serde_json::json!({
        "id": "old-1", "jobUrl": "", "companyName": "Acme", "personName": "Jane",
        "channel": "email", "status": "draft", "createdAt": 1, "updatedAt": 2
    });
    let dir = TempDir::new().unwrap();
    let store = ReferralStore::open(dir.path()).unwrap();
    store.import(&serde_json::json!([payload])).unwrap();
    assert_eq!(store.list()[0].recipient_email, "");
}

#[test]
fn upsert_rejects_a_garbage_recipient_email_and_stores_nothing() {
    let dir = TempDir::new().unwrap();
    let store = ReferralStore::open(dir.path()).unwrap();
    for bad in ["nope", "a b@c.com", &format!("{}@x.com", "a".repeat(250))] {
        let mut rec = make_contact("ref-1", "");
        rec.recipient_email = bad.into();
        assert!(store.upsert(&rec).is_err(), "{bad}");
    }
    assert!(store.list().is_empty());
}

#[test]
fn list_by_job_returns_empty_for_unknown_url() {
    let dir = TempDir::new().unwrap();
    let store = ReferralStore::open(dir.path()).unwrap();
    store
        .upsert(&make_contact("ref-1", "https://acme.com/jobs/1"))
        .unwrap();

    let result = store.list_by_job("https://no-such-company.io/jobs/99");
    assert!(result.is_empty());
}

// ── created_at immutability ───────────────────────────────────────────────────

#[test]
fn update_without_recipient_email_keeps_the_stored_one() {
    let dir = TempDir::new().unwrap();
    let store = ReferralStore::open(dir.path()).unwrap();
    let mut rec = make_contact("ref-1", "");
    rec.recipient_email = "jane@acme.com".into();
    store.save(&rec).unwrap();
    rec.recipient_email = String::new();
    rec.status = "sent".into();
    let saved = store.save(&rec).unwrap();
    assert_eq!(saved.status, "sent");
    assert_eq!(saved.recipient_email, "jane@acme.com");
}
