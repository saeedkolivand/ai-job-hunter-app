use super::*;
use crate::ai_generations::AiGenerationRecord;
use crate::applications::ApplicationStore;

fn rec(job_url: &str) -> AiGenerationRecord {
    AiGenerationRecord {
        id: "gen-1".into(),
        created_at: 1,
        candidate_name: "Jane".into(),
        job_title: "Engineer".into(),
        company_name: "Acme".into(),
        resume_language: "en".into(),
        job_ad_language: "en".into(),
        target_language: "en".into(),
        mismatch: false,
        top_requirements: vec![],
        mode: "resume".into(),
        resume_text: "r".into(),
        cover_letter_text: String::new(),
        job_ad: String::new(),
        job_url: job_url.into(),
        board: "linkedin".into(),
        application_answers: vec![],
        company_brief: String::new(),
        interview_questions: vec![],
        email_subject: String::new(),
        email_body: String::new(),
        application_id: None,
        quality_report: String::new(),
        last_export_template: None,
        base_resume_id: None,
    }
}

/// #1358: a job-less generation must not mint an Application row.
#[test]
fn link_application_skips_the_upsert_for_a_blank_job_url() {
    let dir = tempfile::TempDir::new().unwrap();
    let apps = ApplicationStore::open(dir.path()).unwrap();
    for blank in ["", "   "] {
        let mut r = rec(blank);
        link_application(Some(&apps), None, &mut r);
        assert!(r.application_id.is_none());
    }
    assert!(apps.list().is_empty(), "no Application for a job-less save");
}

#[test]
fn link_application_links_a_generation_that_names_a_posting() {
    let dir = tempfile::TempDir::new().unwrap();
    let apps = ApplicationStore::open(dir.path()).unwrap();
    let mut r = rec("https://acme.example/jobs/1");
    link_application(Some(&apps), None, &mut r);
    assert_eq!(apps.list().len(), 1);
    assert_eq!(
        r.application_id.as_deref(),
        Some(apps.list()[0].id.as_str())
    );
    // #1447: generating for a posting saves the job; it never records a submission.
    assert_eq!(
        apps.list()[0].status,
        crate::applications::ApplicationStatus::Saved
    );
    assert!(apps.list()[0].applied_at.is_none());
}

fn gen_store() -> (tempfile::TempDir, crate::ai_generations::AiGenerationStore) {
    let dir = tempfile::TempDir::new().unwrap();
    let store = crate::ai_generations::AiGenerationStore::open(&dir.path().to_path_buf()).unwrap();
    (dir, store)
}

fn library_with(id: &str, title: &str) -> (tempfile::TempDir, crate::documents::DocumentStore) {
    let dir = tempfile::TempDir::new().unwrap();
    let docs = crate::documents::DocumentStore::open(&dir.path().to_path_buf()).unwrap();
    docs.insert(&crate::documents::DocumentRecord {
        id: id.into(),
        title: title.into(),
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
    (dir, docs)
}

#[test]
fn link_application_snapshots_the_library_resume_on_the_application() {
    let dir = tempfile::TempDir::new().unwrap();
    let apps = ApplicationStore::open(dir.path()).unwrap();
    let (_d, docs) = library_with("doc-1", "Fullstack");
    let mut r = rec("https://acme.example/jobs/1");
    r.base_resume_id = Some("doc-1".into());
    let (_g, gens) = gen_store();
    save_linked(&gens, Some(&apps), Some(&docs), r.clone()).unwrap();

    let app = &apps.list()[0];
    let r = gens.find_for_job("https://acme.example/jobs/1").unwrap();
    assert_eq!(app.base_resume_id.as_deref(), Some("doc-1"));
    assert_eq!(app.base_resume_title.as_deref(), Some("Fullstack"));
    assert_eq!(r.base_resume_id.as_deref(), Some("doc-1"));

    // A later run with no library résumé must not wipe the snapshot, even after a rename.
    docs.set_title("doc-1", "Renamed").unwrap();
    let mut again = rec("https://acme.example/jobs/1");
    again.id = "gen-2".into();
    save_linked(&gens, Some(&apps), Some(&docs), again).unwrap();
    let app = &apps.list()[0];
    assert_eq!(app.base_resume_id.as_deref(), Some("doc-1"));
    assert_eq!(app.base_resume_title.as_deref(), Some("Fullstack"));
}

#[test]
fn a_failed_generation_save_leaves_the_application_snapshot_unchanged() {
    let dir = tempfile::TempDir::new().unwrap();
    let apps = ApplicationStore::open(dir.path()).unwrap();
    let (_d, docs) = library_with("doc-1", "Fullstack");
    let (_g, gens) = gen_store();
    // A row already holds this id under another job, so the insert below hits the
    // primary key and the save fails.
    gens.save_application(rec("https://other.example/jobs/9"))
        .unwrap();
    let mut r = rec("https://acme.example/jobs/1");
    r.base_resume_id = Some("doc-1".into());
    assert!(save_linked(&gens, Some(&apps), Some(&docs), r).is_err());

    let app = apps
        .list()
        .into_iter()
        .find(|a| a.job_url.contains("acme.example"))
        .expect("the Application is still linked before the save");
    assert_eq!((app.base_resume_id, app.base_resume_title), (None, None));
}

#[test]
fn an_id_that_is_not_a_stored_document_is_dropped_everywhere() {
    let dir = tempfile::TempDir::new().unwrap();
    let apps = ApplicationStore::open(dir.path()).unwrap();
    let (_d, docs) = library_with("doc-1", "Fullstack");
    for url in ["https://acme.example/jobs/2", ""] {
        let mut r = rec(url);
        r.base_resume_id = Some("not-a-document".into());
        link_application(Some(&apps), Some(&docs), &mut r);
        assert_eq!(r.base_resume_id, None, "unverified id kept for {url:?}");
    }
    assert_eq!(apps.list()[0].base_resume_id, None);
}
