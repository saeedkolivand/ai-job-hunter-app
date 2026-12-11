//! Base résumés: the migration, the one base-set definition, rename, and the per-job pick.

use super::{support::*, *};
use crate::data_store::DataStore;
use crate::documents::base::MAX_TITLE_CHARS;

const JOB: &str = "https://example.com/jobs/42";

/// Two documents: `old` (created first, so the default) and `new`.
fn two_docs(store: &DocumentStore) {
    store
        .insert(&DocumentRecord {
            created_at: 1_000,
            ..record("old", "old text")
        })
        .unwrap();
    store
        .insert(&DocumentRecord {
            created_at: 2_000,
            ..record("new", "new text")
        })
        .unwrap();
}

fn ids(docs: Vec<DocumentRecord>) -> Vec<String> {
    docs.into_iter().map(|d| d.id).collect()
}

#[test]
#[serial]
fn the_migration_marks_only_the_current_default_row() {
    let (_tmp, dir) = seeded_before("add_is_base_column", |conn| {
        for (id, created, default) in [("a", 1, 0), ("b", 2, 1), ("c", 3, 0)] {
            conn.execute(
                "INSERT INTO documents (id, title, name, text, created_at, indexed, is_default)
                 VALUES (?1, 't', 'n', 'x', ?2, 0, ?3)",
                params![id, created, default],
            )
            .unwrap();
        }
    });
    let store = DocumentStore::open(&dir).unwrap();
    let marked: Vec<_> = store
        .list()
        .into_iter()
        .filter(|d| d.is_base)
        .map(|d| d.id)
        .collect();
    assert_eq!(marked, vec!["b".to_string()]);
}

#[test]
#[serial]
fn the_migration_falls_back_to_the_newest_row_when_nothing_is_flagged_default() {
    let (_tmp, dir) = seeded_before("add_is_base_column", |conn| {
        for (id, created) in [("a", 1), ("b", 2)] {
            conn.execute(
                "INSERT INTO documents (id, title, name, text, created_at, indexed, is_default)
                 VALUES (?1, 't', 'n', 'x', ?2, 0, 0)",
                params![id, created],
            )
            .unwrap();
        }
    });
    let store = DocumentStore::open(&dir).unwrap();
    assert_eq!(ids(store.base_set()), vec!["b".to_string()]);
}

#[test]
fn base_set_is_the_default_document_until_something_is_marked() {
    let (_dir, store) = open_store();
    assert!(store.base_set().is_empty());
    two_docs(&store);
    assert_eq!(ids(store.base_set()), vec!["old".to_string()]);

    store.set_base("new", true).unwrap();
    assert_eq!(ids(store.base_set()), vec!["new".to_string()]);
    store.set_base("old", true).unwrap();
    assert_eq!(
        ids(store.base_set()),
        vec!["old".to_string(), "new".to_string()],
        "marked set, oldest first"
    );
    store.set_base("old", false).unwrap();
    store.set_base("new", false).unwrap();
    assert_eq!(ids(store.base_set()), vec!["old".to_string()]);
}

#[test]
fn set_base_on_a_missing_document_is_an_error() {
    let (_dir, store) = open_store();
    assert!(store.set_base("nope", true).is_err());
}

#[test]
fn set_title_trims_and_rejects_blank_and_overlong() {
    let (_dir, store) = open_store();
    two_docs(&store);
    store.set_title("old", "  Fullstack  ").unwrap();
    assert_eq!(store.get("old").unwrap().title, "Fullstack");
    assert!(store.set_title("old", "   ").is_err());
    assert!(store
        .set_title("old", &"x".repeat(MAX_TITLE_CHARS + 1))
        .is_err());
    assert!(store.set_title("nope", "Role").is_err());
    assert_eq!(store.get("old").unwrap().title, "Fullstack");
}

#[test]
fn a_pick_must_name_a_base_resume_and_is_keyed_by_the_canonical_url() {
    let (_dir, store) = open_store();
    two_docs(&store);
    store.set_base("new", true).unwrap();

    assert!(store.set_pick(JOB, "old").is_err(), "old is not marked");
    assert!(store.set_pick("  ", "new").is_err());
    store.set_pick(JOB, "new").unwrap();
    // The same job under a tracking-param url resolves to the same key.
    assert_eq!(
        store.valid_pick("https://example.com/jobs/42?utm_source=x"),
        Some("new".to_string())
    );
    store.clear_pick(JOB).unwrap();
    assert_eq!(store.valid_pick(JOB), None);
}

#[test]
fn unmarking_hides_that_resumes_picks_and_re_marking_restores_them() {
    let (_dir, store) = open_store();
    two_docs(&store);
    store.set_base("old", true).unwrap();
    store.set_base("new", true).unwrap();
    store.set_pick(JOB, "new").unwrap();
    store.set_pick("https://example.com/jobs/7", "old").unwrap();

    store.set_base("new", false).unwrap();
    assert_eq!(count_table(&store, "job_resume_picks"), 2, "rows kept");
    assert_eq!(store.valid_pick(JOB), None, "dormant while unmarked");
    assert_eq!(
        store.valid_pick("https://example.com/jobs/7"),
        Some("old".to_string())
    );

    store.set_base("new", true).unwrap();
    assert_eq!(store.valid_pick(JOB), Some("new".to_string()), "restored");
}

#[test]
fn set_pick_follows_the_default_document_fallback_when_nothing_is_marked() {
    let (_dir, store) = open_store();
    two_docs(&store);
    // Nothing marked → the base set is [default document] ("old").
    store.set_pick(JOB, "old").unwrap();
    assert!(store.set_pick(JOB, "new").is_err());
    assert_eq!(store.valid_pick(JOB), Some("old".to_string()));
}

#[test]
fn removing_a_document_deletes_its_picks() {
    let (_dir, store) = open_store();
    two_docs(&store);
    store.set_base("old", true).unwrap();
    store.set_base("new", true).unwrap();
    store.set_pick(JOB, "new").unwrap();
    store.remove("new").unwrap();
    assert_eq!(count_table(&store, "job_resume_picks"), 0);
}

#[test]
fn is_base_survives_export_import_and_an_old_backup_imports_as_unmarked() {
    let (_dir, store) = open_store();
    two_docs(&store);
    store.set_base("new", true).unwrap();
    let mut exported = store.export();

    let (_dir2, restored) = open_store();
    assert_eq!(restored.import(&exported).unwrap(), 2);
    assert!(restored.get("new").unwrap().is_base);
    assert!(!restored.get("old").unwrap().is_base);

    // A backup written before this feature has no `isBase` key at all.
    for row in exported.as_array_mut().unwrap() {
        row.as_object_mut().unwrap().remove("isBase");
    }
    assert_eq!(restored.import(&exported).unwrap(), 2);
    assert!(restored.list().iter().all(|d| !d.is_base));
}

#[test]
fn a_synced_unmark_hides_the_pick_and_a_synced_re_mark_restores_it() {
    use crate::data_store::SyncSection;
    let (_dir, store) = open_store();
    two_docs(&store);
    store.set_base("old", true).unwrap();
    store.set_base("new", true).unwrap();
    store.set_pick(JOB, "new").unwrap();

    let sync_with = |is_base: bool| {
        let mut payload = serde_json::to_value(store.get("new").unwrap()).unwrap();
        payload["isBase"] = serde_json::Value::Bool(is_base);
        store.upsert_record("new", &payload).unwrap();
    };
    sync_with(false);
    assert!(!store.get("new").unwrap().is_base);
    assert_eq!(store.valid_pick(JOB), None, "hidden while unmarked");
    sync_with(true);
    assert_eq!(
        store.valid_pick(JOB),
        Some("new".to_string()),
        "active again"
    );
}
