//! The `base_resume_id` / `base_resume_title` snapshot columns: migration, the setter,
//! the never-clobber-with-nothing rule, and the backup round trip.

use super::{support::*, *};

#[test]
fn the_migration_adds_nullable_columns_and_keeps_legacy_rows() {
    let dir = TempDir::new().unwrap();
    seed_legacy_row(dir.path(), 4, "app-legacy");
    let store = ApplicationStore::open(dir.path()).unwrap();
    let app = store.get("app-legacy").expect("legacy row survives");
    assert_eq!((app.base_resume_id, app.base_resume_title), (None, None));
}

#[test]
fn set_base_resume_records_both_values_and_a_blank_id_is_a_no_op() {
    let (_dir, store) = open_store();
    let id = track(&store, "Acme", "Engineer");
    store.set_base_resume(&id, "doc-1", "Fullstack").unwrap();
    let app = store.get(&id).unwrap();
    assert_eq!(app.base_resume_id.as_deref(), Some("doc-1"));
    assert_eq!(app.base_resume_title.as_deref(), Some("Fullstack"));

    store.set_base_resume(&id, "  ", "").unwrap();
    assert_eq!(
        store.get(&id).unwrap().base_resume_id.as_deref(),
        Some("doc-1"),
        "a run without a library résumé never clears the recorded one"
    );
}

#[test]
fn a_later_edit_or_re_upsert_keeps_the_snapshot() {
    let (_dir, store) = open_store();
    let url = "https://acme.example/jobs/9";
    let id = saved(&store, url);
    store.set_base_resume(&id, "doc-1", "Fullstack").unwrap();

    edit(&store, &id, |p| p.notes = Some("called".into()));
    saved(&store, url); // re-track merges into the same row
    let app = store.get(&id).unwrap();
    assert_eq!(app.base_resume_id.as_deref(), Some("doc-1"));
    assert_eq!(app.base_resume_title.as_deref(), Some("Fullstack"));
}

#[test]
fn the_snapshot_survives_export_and_import() {
    let (_dir, store) = open_store();
    let id = track(&store, "Acme", "Engineer");
    store.set_base_resume(&id, "doc-1", "Fullstack").unwrap();
    let bundle = store.export();

    let (_dir2, restored) = open_store();
    restored.import(&bundle).unwrap();
    let app = restored.get(&id).unwrap();
    assert_eq!(app.base_resume_id.as_deref(), Some("doc-1"));
    assert_eq!(app.base_resume_title.as_deref(), Some("Fullstack"));
}
