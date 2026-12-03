use super::*;
use tempfile::TempDir;

// ── helpers ───────────────────────────────────────────────────────────────────

fn make_contact(id: &str, job_url: &str) -> ReferralContact {
    ReferralContact {
        id: id.into(),
        job_url: job_url.into(),
        company_name: "Acme".into(),
        person_name: "Jane Smith".into(),
        person_role: "Engineering Manager".into(),
        linkedin_url: "".into(),
        email_draft: "".into(),
        message_draft: "Hi Jane".into(),
        invite_note_draft: "".into(),
        channel: "linkedin_message".into(),
        status: "draft".into(),
        notes: "".into(),
        purpose: "referral".into(),
        created_at: 1_000,
        updated_at: 1_000,
    }
}

// ── upsert / list / list_by_job ───────────────────────────────────────────────

#[test]
fn upsert_inserts_new_row_and_list_returns_it() {
    let dir = TempDir::new().unwrap();
    let store = ReferralStore::open(dir.path()).unwrap();

    store
        .upsert(&make_contact("ref-1", "https://acme.com/jobs/1"))
        .unwrap();

    let list = store.list();
    assert_eq!(list.len(), 1);
    assert_eq!(list[0].id, "ref-1");
    assert_eq!(list[0].company_name, "Acme");
    assert_eq!(list[0].person_name, "Jane Smith");
    assert_eq!(list[0].job_url, "https://acme.com/jobs/1");
}

#[test]
fn list_by_job_returns_only_matching_job_url() {
    let dir = TempDir::new().unwrap();
    let store = ReferralStore::open(dir.path()).unwrap();

    store
        .upsert(&make_contact("ref-1", "https://acme.com/jobs/1"))
        .unwrap();
    store
        .upsert(&make_contact("ref-2", "https://beta.com/jobs/9"))
        .unwrap();
    store
        .upsert(&make_contact("ref-3", "https://acme.com/jobs/1"))
        .unwrap();

    let by_job = store.list_by_job("https://acme.com/jobs/1");
    assert_eq!(by_job.len(), 2);
    assert!(by_job
        .iter()
        .all(|r| r.job_url == "https://acme.com/jobs/1"));

    // The beta job row must NOT appear.
    assert!(!by_job.iter().any(|r| r.id == "ref-2"));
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
fn created_at_is_immutable_after_first_insert() {
    let dir = TempDir::new().unwrap();
    let store = ReferralStore::open(dir.path()).unwrap();

    // Insert with created_at = 1000.
    let original = make_contact("ref-1", "https://acme.com/jobs/1");
    store.upsert(&original).unwrap();

    // Upsert the SAME id with a different created_at (99999) and changed fields.
    let mut updated = original.clone();
    updated.created_at = 99_999;
    updated.updated_at = 2_000;
    updated.person_role = "VP Engineering".into();
    updated.message_draft = "Updated message".into();
    store.upsert(&updated).unwrap();

    let list = store.list();
    assert_eq!(list.len(), 1, "upsert must not duplicate the row");

    let row = &list[0];
    // created_at must be the ORIGINAL value — COALESCE keeps it.
    assert_eq!(
        row.created_at, 1_000,
        "created_at must remain 1_000; got {}",
        row.created_at
    );
    // Other mutable fields MUST be updated.
    assert_eq!(row.updated_at, 2_000);
    assert_eq!(row.person_role, "VP Engineering");
    assert_eq!(row.message_draft, "Updated message");
}

// ── remove ────────────────────────────────────────────────────────────────────

#[test]
fn remove_deletes_the_row_by_id() {
    let dir = TempDir::new().unwrap();
    let store = ReferralStore::open(dir.path()).unwrap();

    store
        .upsert(&make_contact("ref-1", "https://acme.com/jobs/1"))
        .unwrap();
    store
        .upsert(&make_contact("ref-2", "https://acme.com/jobs/1"))
        .unwrap();

    store.remove("ref-1").unwrap();

    let list = store.list();
    assert_eq!(list.len(), 1);
    assert_eq!(list[0].id, "ref-2");
}

#[test]
fn remove_unknown_id_is_a_noop_and_returns_ok() {
    let dir = TempDir::new().unwrap();
    let store = ReferralStore::open(dir.path()).unwrap();
    store
        .upsert(&make_contact("ref-1", "https://acme.com/jobs/1"))
        .unwrap();

    // Removing a non-existent id should not fail.
    store.remove("does-not-exist").unwrap();

    assert_eq!(store.list().len(), 1, "existing row must be untouched");
}

// ── clear_all ─────────────────────────────────────────────────────────────────

#[test]
fn clear_all_empties_the_table() {
    let dir = TempDir::new().unwrap();
    let store = ReferralStore::open(dir.path()).unwrap();

    store
        .upsert(&make_contact("ref-1", "https://acme.com/jobs/1"))
        .unwrap();
    store
        .upsert(&make_contact("ref-2", "https://acme.com/jobs/2"))
        .unwrap();

    store.clear_all().unwrap();

    assert!(
        store.list().is_empty(),
        "table must be empty after clear_all"
    );
}

// ── command-layer allowlist (store-level contract) ────────────────────────────
// NOTE: The `referrals_upsert` and `referrals_remove` commands require an
// `AppHandle` (Tauri runtime state), which cannot be constructed in a plain unit
// test without a full Tauri app harness. The allowlist validation is therefore
// NOT covered here at the command level.
//
// The ALLOWED_CHANNELS / ALLOWED_STATUSES guard in commands/referrals.rs is still
// exercised end-to-end by the renderer's Zod schema test
// (`packages/shared/src/schemas/…`) + the integration test suite. If you add a
// pure-function extraction of the allowlist logic (a fn that takes a &str and
// returns a bool, independent of AppHandle), add a unit test here alongside it.

// ── purpose ───────────────────────────────────────────────────────────────────

#[test]
fn upsert_rejects_an_unknown_purpose_and_stores_nothing() {
    let dir = TempDir::new().unwrap();
    let store = ReferralStore::open(dir.path()).unwrap();
    let mut rec = make_contact("ref-1", "https://acme.com/jobs/1");
    rec.purpose = "spam".into();

    assert!(store.upsert(&rec).is_err());
    assert!(store.list().is_empty());
}

#[test]
fn every_allowed_purpose_round_trips_through_the_store() {
    let dir = TempDir::new().unwrap();
    let store = ReferralStore::open(dir.path()).unwrap();
    for (i, purpose) in ALLOWED_PURPOSES.iter().enumerate() {
        let mut rec = make_contact(&format!("ref-{i}"), "https://acme.com/jobs/1");
        rec.purpose = (*purpose).into();
        store.upsert(&rec).unwrap();
    }
    let mut got: Vec<String> = store.list().into_iter().map(|r| r.purpose).collect();
    got.sort();
    let mut want: Vec<String> = ALLOWED_PURPOSES.iter().map(|p| (*p).to_string()).collect();
    want.sort();
    assert_eq!(got, want);
}

#[test]
fn migration_on_an_existing_v1_database_keeps_rows_as_referral() {
    let dir = TempDir::new().unwrap();
    {
        // A database exactly as the first migration left it, with a row in it.
        let mut conn = crate::db::open(&dir.path().join("referrals.db")).unwrap();
        run_migrations(&mut conn, &ReferralStore::MIGRATIONS[..1]).unwrap();
        conn.execute(
            "INSERT INTO referrals (id, job_url, company_name, person_name, channel, status)
             VALUES ('old-1', 'https://acme.com/jobs/1', 'Acme', 'Jane', 'email', 'sent')",
            [],
        )
        .unwrap();
    }
    let store = ReferralStore::open(dir.path()).unwrap();
    let list = store.list();
    assert_eq!(list.len(), 1);
    assert_eq!(list[0].id, "old-1");
    assert_eq!(list[0].purpose, "referral");
    assert_eq!(list[0].status, "sent");
}

#[test]
fn export_then_import_round_trips_purpose() {
    let src_dir = TempDir::new().unwrap();
    let src = ReferralStore::open(src_dir.path()).unwrap();
    let mut rec = make_contact("ref-1", "https://acme.com/jobs/1");
    rec.purpose = "thank_you".into();
    src.upsert(&rec).unwrap();

    let dst_dir = TempDir::new().unwrap();
    let dst = ReferralStore::open(dst_dir.path()).unwrap();
    assert_eq!(dst.import(&src.export()).unwrap(), 1);
    assert_eq!(dst.list()[0].purpose, "thank_you");
}

#[test]
fn payload_without_purpose_imports_and_syncs_as_referral() {
    // An older backup bundle / older-peer sync payload has no `purpose` key.
    let payload = serde_json::json!({
        "id": "old-1", "jobUrl": "https://acme.com/jobs/1", "companyName": "Acme",
        "personName": "Jane", "channel": "email", "status": "draft",
        "createdAt": 1, "updatedAt": 2
    });
    let dir = TempDir::new().unwrap();
    let store = ReferralStore::open(dir.path()).unwrap();
    store.import(&serde_json::json!([payload.clone()])).unwrap();
    assert_eq!(store.list()[0].purpose, "referral");

    let other = TempDir::new().unwrap();
    let synced = ReferralStore::open(other.path()).unwrap();
    crate::data_store::SyncSection::upsert_record(&synced, "old-1", &payload).unwrap();
    assert_eq!(synced.list()[0].purpose, "referral");
}

// ── purpose: omitted vs supplied, hostile import ──────────────────────────────

#[test]
fn update_without_purpose_keeps_the_stored_purpose() {
    let dir = TempDir::new().unwrap();
    let store = ReferralStore::open(dir.path()).unwrap();
    let mut rec = make_contact("ref-1", "https://acme.com/jobs/1");
    rec.purpose = "thank_you".into();
    store.upsert(&rec).unwrap();

    rec.purpose = String::new(); // request omitted `purpose`
    rec.status = "sent".into();
    rec.updated_at = 2_000;
    store.upsert(&rec).unwrap();

    let row = store.get("ref-1").unwrap();
    assert_eq!(row.purpose, "thank_you");
    assert_eq!(row.status, "sent");
}

#[test]
fn insert_without_purpose_stores_referral() {
    let dir = TempDir::new().unwrap();
    let store = ReferralStore::open(dir.path()).unwrap();
    let mut rec = make_contact("ref-1", "https://acme.com/jobs/1");
    rec.purpose = String::new();
    store.upsert(&rec).unwrap();
    assert_eq!(store.get("ref-1").unwrap().purpose, "referral");
}

#[test]
fn update_with_a_purpose_changes_it() {
    let dir = TempDir::new().unwrap();
    let store = ReferralStore::open(dir.path()).unwrap();
    let mut rec = make_contact("ref-1", "https://acme.com/jobs/1");
    store.upsert(&rec).unwrap();
    rec.purpose = "recruiter".into();
    store.upsert(&rec).unwrap();
    assert_eq!(store.get("ref-1").unwrap().purpose, "recruiter");
}

#[test]
fn import_and_sync_coerce_an_unknown_purpose_to_referral() {
    let payload = serde_json::json!({
        "id": "bad-1", "jobUrl": "u", "companyName": "Acme", "personName": "Jane",
        "channel": "email", "status": "draft", "purpose": "anything",
        "createdAt": 1, "updatedAt": 2
    });
    let dir = TempDir::new().unwrap();
    let store = ReferralStore::open(dir.path()).unwrap();
    assert_eq!(
        store.import(&serde_json::json!([payload.clone()])).unwrap(),
        1
    );
    assert_eq!(store.get("bad-1").unwrap().purpose, "referral");

    let other = TempDir::new().unwrap();
    let synced = ReferralStore::open(other.path()).unwrap();
    crate::data_store::SyncSection::upsert_record(&synced, "bad-1", &payload).unwrap();
    assert_eq!(synced.get("bad-1").unwrap().purpose, "referral");
}

#[test]
fn cold_intro_row_round_trips_with_empty_job_url_and_survives_sync() {
    let dir = TempDir::new().unwrap();
    let store = ReferralStore::open(dir.path()).unwrap();
    let mut rec = make_contact("ref-cold", "");
    rec.purpose = "cold_intro".into();
    rec.channel = "email".into();
    let saved = store.save(&rec).unwrap();
    assert_eq!(
        (saved.purpose.as_str(), saved.job_url.as_str()),
        ("cold_intro", "")
    );
    // Listed under no job, even the empty one: the by-job read is for real urls.
    assert!(store.list_by_job("https://acme.com/jobs/1").is_empty());

    let other = TempDir::new().unwrap();
    let synced = ReferralStore::open(other.path()).unwrap();
    synced.import(&store.export()).unwrap();
    assert_eq!(synced.get("ref-cold").unwrap().purpose, "cold_intro");
    let payload = serde_json::to_value(&rec).unwrap();
    crate::data_store::SyncSection::upsert_record(&synced, "ref-cold", &payload).unwrap();
    assert_eq!(synced.get("ref-cold").unwrap().purpose, "cold_intro");
}

#[test]
fn save_returns_the_resolved_row_and_errors_when_it_cannot_be_read_back() {
    let dir = TempDir::new().unwrap();
    let store = ReferralStore::open(dir.path()).unwrap();
    let mut rec = make_contact("ref-1", "https://acme.com/jobs/1");
    rec.purpose = "thank_you".into();
    store.save(&rec).unwrap();
    rec.purpose = String::new(); // request omitted `purpose`
    assert_eq!(store.save(&rec).unwrap().purpose, "thank_you");

    // A row that vanishes right after the write: an error, and no duplicate row.
    store
        .conn
        .lock()
        .execute_batch(
            "CREATE TRIGGER vanish AFTER INSERT ON referrals
             BEGIN DELETE FROM referrals WHERE id = NEW.id; END;",
        )
        .unwrap();
    let before = store.list().len();
    assert!(store
        .save(&make_contact("ref-2", "https://acme.com/jobs/2"))
        .is_err());
    assert_eq!(store.list().len(), before);
}
