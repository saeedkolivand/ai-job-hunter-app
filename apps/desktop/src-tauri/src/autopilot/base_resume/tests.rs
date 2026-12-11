use super::*;
use crate::autopilot::tests::support::found_job;

fn doc(id: &str, text: &str) -> DocumentRecord {
    let mut d = DocumentRecord::from_import(id.into(), None, text.into());
    d.id = id.into();
    d
}

#[test]
fn blank_text_résumés_are_not_usable() {
    let base = BaseResumes::new(vec![doc("a", "  \n"), doc("b", "rust")]);
    assert_eq!(base.docs().len(), 1);
    assert!(BaseResumes::new(vec![doc("a", "")]).is_empty());
}

#[test]
fn text_for_prefers_the_jobs_own_résumé_then_the_first() {
    let base = BaseResumes::new(vec![doc("a", "alpha"), doc("b", "beta")]);
    let mut job = found_job("https://x.test/1", 1);
    assert_eq!(
        base.text_for(&job),
        "alpha",
        "legacy job: first base résumé"
    );
    job.base_resume_id = Some("b".into());
    assert_eq!(base.text_for(&job), "beta");
    job.base_resume_id = Some("gone".into());
    assert_eq!(
        base.text_for(&job),
        "alpha",
        "unmarked since: first base résumé"
    );
    assert_eq!(BaseResumes::default().text_for(&job), "");
}
