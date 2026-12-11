//! The nullable `base_resume_id` column: migration, merge (never replaced by `None`), and
//! the backup round trip.

use super::{support::*, *};

const JOB: &str = "https://acme.com/job/1";

#[test]
fn migration_adds_a_nullable_column_and_keeps_legacy_rows() {
    let dir = TempDir::new().unwrap();
    {
        let (conn, _) = conn_before(&dir, "add_base_resume_id");
        assert!(!crate::db::column_exists(
            &conn,
            "ai_generations",
            "base_resume_id"
        ));
        conn.execute(
            "INSERT INTO ai_generations (id, created_at, resume_text) VALUES ('legacy', 1000, 'R')",
            [],
        )
        .unwrap();
    }
    let store = AiGenerationStore::open(&dir.path().to_path_buf()).unwrap();
    assert_eq!(store.list()[0].base_resume_id, None);
}

#[test]
fn a_save_without_a_base_resume_keeps_the_stored_one_and_a_new_one_replaces_it() {
    let (_dir, store) = open_store();
    store
        .save_application(AiGenerationRecord {
            base_resume_id: Some("doc-1".into()),
            ..record("g1", JOB)
        })
        .unwrap();
    store.save_application(record("g2", JOB)).unwrap();
    assert_eq!(store.list()[0].base_resume_id.as_deref(), Some("doc-1"));

    store
        .save_application(AiGenerationRecord {
            base_resume_id: Some("doc-2".into()),
            ..record("g3", JOB)
        })
        .unwrap();
    assert_eq!(store.list()[0].base_resume_id.as_deref(), Some("doc-2"));
}

#[test]
fn the_base_resume_survives_export_and_import() {
    use crate::data_store::DataStore;
    let (_dir, store) = open_store();
    store
        .save_application(AiGenerationRecord {
            base_resume_id: Some("doc-1".into()),
            ..record("g1", JOB)
        })
        .unwrap();
    let (_dir2, restored) = open_store();
    restored.import(&store.export()).unwrap();
    assert_eq!(restored.list()[0].base_resume_id.as_deref(), Some("doc-1"));
}

#[test]
fn a_tailoring_run_states_its_source_and_an_unrelated_save_keeps_it() {
    let (_dir, store) = open_store();
    store
        .save_tailoring_run(AiGenerationRecord {
            base_resume_id: Some("doc-a".into()),
            ..record("g1", JOB)
        })
        .unwrap();
    // An answers/email save carries no résumé claim: keeps A.
    store.save_application(record("g2", JOB)).unwrap();
    assert_eq!(store.list()[0].base_resume_id.as_deref(), Some("doc-a"));

    // A pasted-text tailoring run clears it.
    store.save_tailoring_run(record("g3", JOB)).unwrap();
    assert_eq!(store.list()[0].base_resume_id, None);
}
