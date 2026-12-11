//! The legacy-résumé import: match → mark, no match → import, idempotent, failure retries.

use std::path::Path;

use tempfile::TempDir;

use super::*;
use crate::autopilot::tests::support::autopilot_fixture;

const CV: &str = "Senior Rust engineer, kubernetes, 8 years";

/// A store whose `autopilots.json` is the legacy shape: each `(id, name, text)` still carries its
/// pasted `resumeText`. Written as JSON, so the real serde path loads it.
fn legacy_store(dir: &Path, rows: &[(&str, &str, Option<&str>)]) -> AutopilotStore {
    let list: Vec<Autopilot> = rows
        .iter()
        .map(|(id, name, text)| Autopilot {
            id: (*id).into(),
            name: (*name).into(),
            legacy_resume_text: text.map(String::from),
            ..autopilot_fixture()
        })
        .collect();
    std::fs::write(
        dir.join("autopilots.json"),
        serde_json::to_string(&list).unwrap(),
    )
    .unwrap();
    AutopilotStore::new(&dir.to_path_buf())
}

fn doc(id: &str, text: &str) -> DocumentRecord {
    let mut d = DocumentRecord::from_import(format!("{id}.pdf"), None, text.into());
    d.id = id.into();
    d
}

fn setup() -> (TempDir, DocumentStore) {
    let tmp = TempDir::new().unwrap();
    let docs = DocumentStore::open(&tmp.path().to_path_buf()).unwrap();
    (tmp, docs)
}

fn texts_left(store: &AutopilotStore) -> Vec<Option<String>> {
    let mut all = store.list();
    all.sort_by(|a, b| a.id.cmp(&b.id));
    all.into_iter().map(|a| a.legacy_resume_text).collect()
}

#[test]
fn a_text_that_is_already_a_document_marks_it_base_and_imports_nothing() {
    let (tmp, docs) = setup();
    docs.insert(&doc("mine", CV)).unwrap();
    docs.insert(&doc("other", "Python data engineer")).unwrap();
    let store = legacy_store(
        tmp.path(),
        &[("a", "Backend roles", Some(&format!("  {CV}\n")))],
    );

    let out = import_legacy_resume_texts(&store, &docs);

    assert_eq!(
        out,
        ImportOutcome {
            marked: 1,
            imported: 0,
            failed: 0
        }
    );
    assert_eq!(docs.list().len(), 2, "no new document");
    let base: Vec<String> = docs.base_set().into_iter().map(|d| d.id).collect();
    assert_eq!(
        base,
        ["mine"],
        "the matching document, alone, is the base set"
    );
    assert_eq!(texts_left(&store), [None]);
}

#[test]
fn a_text_with_no_match_is_imported_titled_after_the_autopilot_and_marked_base() {
    let (tmp, docs) = setup();
    docs.insert(&doc("other", "Python data engineer")).unwrap();
    let store = legacy_store(tmp.path(), &[("a", "Fullstack", Some(CV))]);

    let out = import_legacy_resume_texts(&store, &docs);

    assert_eq!(
        out,
        ImportOutcome {
            marked: 0,
            imported: 1,
            failed: 0
        }
    );
    let base = docs.base_set();
    assert_eq!(base.len(), 1);
    assert_eq!(base[0].title, "Fullstack");
    assert_eq!(base[0].text, CV);
    assert!(base[0].is_base && !base[0].is_default);
    assert!(
        base[0]
            .keywords_json
            .as_deref()
            .is_some_and(|k| k.contains("kubernetes")),
        "keywords cached like any import"
    );
    assert_eq!(texts_left(&store), [None]);
}

#[test]
fn a_second_load_imports_nothing_and_the_clear_survives_a_restart() {
    let (tmp, docs) = setup();
    let store = legacy_store(tmp.path(), &[("a", "Fullstack", Some(CV))]);
    import_legacy_resume_texts(&store, &docs);
    let after_first = docs.list().len();

    assert_eq!(
        import_legacy_resume_texts(&store, &docs),
        ImportOutcome::default()
    );
    let reopened = AutopilotStore::new(&tmp.path().to_path_buf());
    assert_eq!(
        import_legacy_resume_texts(&reopened, &docs),
        ImportOutcome::default()
    );

    assert_eq!(docs.list().len(), after_first, "no second document");
    let on_disk = std::fs::read_to_string(tmp.path().join("autopilots.json")).unwrap();
    assert!(
        !on_disk.contains("resumeText"),
        "the field is gone from disk"
    );
}

#[test]
fn two_autopilots_pasting_the_same_text_share_one_document() {
    let (tmp, docs) = setup();
    let store = legacy_store(
        tmp.path(),
        &[("a", "One", Some(CV)), ("b", "Two", Some(CV))],
    );

    let out = import_legacy_resume_texts(&store, &docs);

    assert_eq!((out.imported, out.marked), (1, 1));
    assert_eq!(docs.list().len(), 1);
}

#[test]
fn blank_and_absent_texts_import_nothing_and_a_blank_husk_is_cleared() {
    let (tmp, docs) = setup();
    let store = legacy_store(tmp.path(), &[("a", "A", Some("  \n")), ("b", "B", None)]);

    assert_eq!(
        import_legacy_resume_texts(&store, &docs),
        ImportOutcome::default()
    );

    assert!(docs.list().is_empty());
    assert_eq!(texts_left(&store), [None, None]);
}

#[test]
fn a_failed_import_keeps_the_text_and_the_retry_imports_exactly_one_document() {
    let (tmp, docs) = setup();
    docs.insert(&doc("other", "Python data engineer")).unwrap();
    let store = legacy_store(tmp.path(), &[("a", "Fullstack", Some(CV))]);
    // Make every INSERT into `documents` fail, through a second connection to the same file.
    let side = rusqlite::Connection::open(tmp.path().join("documents.db")).unwrap();
    side.execute_batch(
        "CREATE TRIGGER block_insert BEFORE INSERT ON documents BEGIN SELECT RAISE(ABORT, 'no'); END;",
    )
    .unwrap();

    let failed = import_legacy_resume_texts(&store, &docs);

    assert_eq!(
        failed,
        ImportOutcome {
            marked: 0,
            imported: 0,
            failed: 1
        }
    );
    assert_eq!(
        texts_left(&store),
        [Some(CV.to_string())],
        "text kept for the retry"
    );
    assert_eq!(docs.list().len(), 1);

    side.execute_batch("DROP TRIGGER block_insert;").unwrap();
    let retried = import_legacy_resume_texts(&store, &docs);
    assert_eq!(
        retried,
        ImportOutcome {
            marked: 0,
            imported: 1,
            failed: 0
        }
    );
    assert_eq!(
        import_legacy_resume_texts(&store, &docs),
        ImportOutcome::default()
    );
    assert_eq!(docs.list().len(), 2, "one import in total");
    assert_eq!(texts_left(&store), [None]);
}
