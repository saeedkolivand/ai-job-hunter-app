use super::*;
use crate::autopilot::tests::support::{autopilot_fixture, found_job_full};
use crate::autopilot::{notes_basis, FoundJob};
use crate::documents::DocumentRecord;

fn doc(id: &str, text: &str) -> DocumentRecord {
    DocumentRecord {
        id: id.into(),
        ..DocumentRecord::from_import(id.into(), None, text.into())
    }
}

#[test]
fn stale_flag_follows_the_resume_the_run_would_use() {
    let stamped = FoundJob {
        description: Some("jd".into()),
        assistant_notes: Some("note".into()),
        notes_basis: Some(notes_basis("cv", Some("jd"))),
        ..found_job_full("https://acme.example/1", "CRM", "Acme", 0)
    };
    let mut ap = Autopilot {
        found_jobs: vec![
            stamped,
            found_job_full("https://acme.example/2", "CRM", "Acme", 0),
        ],
        ..autopilot_fixture()
    };
    mark_notes_stale(&mut ap, &BaseResumes::single("cv"));
    assert!(!ap.found_jobs[0].notes_stale);
    mark_notes_stale(&mut ap, &BaseResumes::single("a different cv"));
    assert!(ap.found_jobs[0].notes_stale, "résumé changed");
    assert!(!ap.found_jobs[1].notes_stale, "no note, nothing to label");
}

/// A note is judged against the base résumé ITS job was scored with, not a single autopilot text.
#[test]
fn each_note_is_judged_against_its_own_base_resume() {
    let noted = |url: &str, resume: &str, id: &str| FoundJob {
        description: Some("jd".into()),
        assistant_notes: Some("note".into()),
        notes_basis: Some(notes_basis(resume, Some("jd"))),
        base_resume_id: Some(id.into()),
        ..found_job_full(url, "CRM", "Acme", 0)
    };
    let mut ap = Autopilot {
        found_jobs: vec![
            noted("https://acme.example/1", "rust cv", "a"),
            noted("https://acme.example/2", "python cv", "b"),
        ],
        ..autopilot_fixture()
    };
    let base = BaseResumes::new(vec![doc("a", "rust cv"), doc("b", "python cv v2")]);
    mark_notes_stale(&mut ap, &base);
    assert!(!ap.found_jobs[0].notes_stale);
    assert!(ap.found_jobs[1].notes_stale, "its résumé was edited");
}
