//! `save_record`: the library-résumé snapshot lands on the generation and the
//! Application only when the generation save succeeds.

use super::super::{empty_record, persist::save_record};
use crate::ai_generations::{AiGenerationRecord, AiGenerationStore};
use crate::applications::{ApplicationMeta, ApplicationOrigin, ApplicationStore};
use crate::documents::{DocumentRecord, DocumentStore};

const URL: &str = "https://acme.example/jobs/5";

struct Fixture {
    _dir: tempfile::TempDir,
    gens: AiGenerationStore,
    apps: ApplicationStore,
    docs: DocumentStore,
    app_id: String,
}

fn fixture() -> Fixture {
    let dir = tempfile::TempDir::new().unwrap();
    let path = dir.path().to_path_buf();
    let gens = AiGenerationStore::open(&path).unwrap();
    let apps = ApplicationStore::open(dir.path()).unwrap();
    let docs = DocumentStore::open(&path).unwrap();
    docs.insert(&DocumentRecord {
        id: "doc-1".into(),
        title: "Fullstack".into(),
        name: "cv.pdf".into(),
        locale: None,
        text: "text".into(),
        pages: None,
        created_at: 1,
        indexed: false,
        is_default: false,
        is_base: true,
        keywords_json: None,
    })
    .unwrap();
    let app_id = apps
        .upsert_for_origin(
            URL,
            "linkedin",
            &ApplicationMeta {
                company: "Acme".into(),
                title: "Engineer".into(),
                ..Default::default()
            },
            ApplicationOrigin::Generate,
            None,
        )
        .unwrap();
    Fixture {
        _dir: dir,
        gens,
        apps,
        docs,
        app_id,
    }
}

fn record(id: &str) -> AiGenerationRecord {
    AiGenerationRecord {
        id: id.into(),
        job_url: URL.into(),
        resume_text: "résumé".into(),
        base_resume_id: Some("doc-1".into()),
        ..empty_record()
    }
}

#[test]
fn a_successful_save_carries_the_resume_on_the_generation_and_the_application() {
    let f = fixture();
    let mut rec = record("gen-ok");
    rec.application_id = Some(f.app_id.clone());
    assert!(save_record(
        &f.gens,
        Some(&f.apps),
        Some(&f.docs),
        rec,
        Some(&f.app_id)
    ));

    let saved = f.gens.find_for_job(URL).unwrap();
    assert_eq!(saved.base_resume_id.as_deref(), Some("doc-1"));
    let app = f.apps.get(&f.app_id).unwrap();
    assert_eq!(app.base_resume_id.as_deref(), Some("doc-1"));
    assert_eq!(app.base_resume_title.as_deref(), Some("Fullstack"));
}

#[test]
fn a_failed_save_leaves_the_application_snapshot_unchanged() {
    let f = fixture();
    // The id is taken by a row for another job, so the insert hits the primary key.
    let mut taken = record("gen-taken");
    taken.job_url = "https://other.example/jobs/1".into();
    taken.base_resume_id = None;
    f.gens.save_application(taken).unwrap();

    assert!(!save_record(
        &f.gens,
        Some(&f.apps),
        Some(&f.docs),
        record("gen-taken"),
        Some(&f.app_id)
    ));
    let app = f.apps.get(&f.app_id).unwrap();
    assert_eq!((app.base_resume_id, app.base_resume_title), (None, None));
}
