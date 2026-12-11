use tempfile::TempDir;

use super::*;
use crate::documents::DocumentRecord;

fn doc(id: &str, text: &str, is_default: bool, created_at: u64) -> DocumentRecord {
    DocumentRecord {
        id: id.into(),
        title: id.into(),
        name: format!("{id}.pdf"),
        locale: None,
        text: text.into(),
        pages: None,
        created_at,
        indexed: false,
        is_default,
        is_base: false,
        keywords_json: None,
    }
}

fn store() -> (TempDir, DocumentStore) {
    let dir = TempDir::new().unwrap();
    let s = DocumentStore::open(&dir.path().to_path_buf()).unwrap();
    s.insert(&doc("older", "older cv", true, 1)).unwrap();
    s.insert(&doc("newer", "newer cv", false, 2)).unwrap();
    (dir, s)
}

#[test]
fn the_requested_resume_is_used_when_it_exists() {
    let (_d, s) = store();
    let r = resume_from(&s, Some("newer")).unwrap();
    assert_eq!((r.id.as_str(), r.text.as_str()), ("newer", "newer cv"));
}

#[test]
fn an_absent_blank_unknown_or_oversized_id_falls_back_to_the_default_document() {
    let (_d, s) = store();
    let long = "x".repeat(MAX_RESUME_ID + 1);
    for id in [
        None,
        Some(""),
        Some("  "),
        Some("missing"),
        Some(long.as_str()),
    ] {
        assert_eq!(resume_from(&s, id).unwrap().id, "older", "{id:?}");
    }
}

#[test]
fn no_documents_means_no_resume() {
    let dir = TempDir::new().unwrap();
    let s = DocumentStore::open(&dir.path().to_path_buf()).unwrap();
    assert!(resume_from(&s, Some("x")).is_none());
}
