use super::*;
use crate::autopilot::tests::support::{autopilot_fixture, found_job_full};
use crate::autopilot::{notes_basis, IdentityReview};

const URL: &str = "https://acme.example/1";

fn noted(resume: &str, description: Option<&str>) -> FoundJob {
    FoundJob {
        description: description.map(str::to_string),
        assistant_notes: Some("note".into()),
        notes_basis: Some(notes_basis(resume, description)),
        ..found_job_full(URL, "CRM", "Acme", 0)
    }
}

fn incoming(description: Option<&str>) -> Vec<FoundJob> {
    vec![FoundJob {
        description: description.map(str::to_string),
        ..found_job_full(URL, "CRM", "Acme", 1)
    }]
}

fn ap(prior: FoundJob) -> Autopilot {
    Autopilot {
        found_jobs: vec![prior],
        ..autopilot_fixture()
    }
}

/// [`settled_note_keys`] with `resume` as the (single) base résumé.
fn settled(ap: &Autopilot, resume: &str, incoming: &[FoundJob]) -> HashSet<String> {
    settled_note_keys(ap, &BaseResumes::single(resume), incoming)
}

fn key() -> String {
    canonical_job_key(URL, "CRM", "Acme")
}

#[test]
fn unchanged_inputs_stay_settled() {
    let keys = settled(&ap(noted("cv", Some("jd"))), "cv", &incoming(Some("jd")));
    assert!(keys.contains(&key()));
}

#[test]
fn a_changed_resume_unsettles_the_job() {
    let keys = settled(&ap(noted("cv", Some("jd"))), "cv v2", &incoming(Some("jd")));
    assert!(!keys.contains(&key()));
}

#[test]
fn a_changed_description_unsettles_the_job() {
    let keys = settled(
        &ap(noted("cv", Some("jd"))),
        "cv",
        &incoming(Some("jd edited")),
    );
    assert!(!keys.contains(&key()));
}

#[test]
fn a_blank_resurfaced_description_compares_against_the_kept_one() {
    // The merge keeps the prior description over a blank one, so nothing changed.
    let keys = settled(&ap(noted("cv", Some("jd"))), "cv", &incoming(Some("  ")));
    assert!(keys.contains(&key()));
}

#[test]
fn blank_resurface_with_changed_resume_regenerates_once_against_the_kept_description() {
    let prior_ap = ap(noted("cv", Some("jd")));
    let mut inc = incoming(Some(""));
    fill_blank_descriptions(&prior_ap, &mut inc);
    assert_eq!(inc[0].description.as_deref(), Some("jd"));
    assert!(crate::autopilot_helpers::grounding::apply_note(
        &mut inc[0],
        "Solid retention background.",
        "cv v2"
    ));
    // The merge keeps "jd" (prior) — the stamp must match exactly that text.
    assert_eq!(
        inc[0].notes_basis.as_deref(),
        Some(notes_basis("cv v2", Some("jd")).as_str())
    );
    // The next run (same résumé, blank again) leaves the stored row settled.
    let next = Autopilot {
        found_jobs: vec![inc.remove(0)],
        ..ap(noted("cv", Some("jd")))
    };
    assert!(settled(&next, "cv v2", &incoming(Some(""))).contains(&key()));
}

#[test]
fn non_blank_incoming_description_is_not_overwritten() {
    let mut inc = incoming(Some("jd edited"));
    fill_blank_descriptions(&ap(noted("cv", Some("jd"))), &mut inc);
    assert_eq!(inc[0].description.as_deref(), Some("jd edited"));
}

#[test]
fn legacy_unstamped_and_unnoted_jobs_stay_settled() {
    let legacy = FoundJob {
        notes_basis: None,
        ..noted("cv", Some("jd"))
    };
    assert!(settled(&ap(legacy), "other cv", &incoming(Some("x"))).contains(&key()));
    let bare = found_job_full(URL, "CRM", "Acme", 0);
    assert!(settled(&ap(bare), "cv", &incoming(Some("jd"))).contains(&key()));
}

#[test]
fn a_row_held_for_identity_review_stays_settled() {
    let held = FoundJob {
        identity_review: Some(IdentityReview {
            resolved_title: "Other".into(),
            resolved_company: "Other".into(),
            resolved_url: "https://other.example/9".into(),
            resolved_external_id: None,
            detected_at: 1,
        }),
        ..noted("cv", Some("jd"))
    };
    assert!(settled(&ap(held), "cv v2", &incoming(Some("jd"))).contains(&key()));
}

/// The résumé compared is the one the job is scored with, not one résumé for the whole autopilot.
#[test]
fn each_job_is_compared_against_its_own_base_resume() {
    let doc = |id: &str, text: &str| crate::documents::DocumentRecord {
        id: id.into(),
        ..crate::documents::DocumentRecord::from_import(id.into(), None, text.into())
    };
    let prior = FoundJob {
        base_resume_id: Some("b".into()),
        ..noted("python cv", Some("jd"))
    };
    let inc = incoming(Some("jd"));
    let ap = ap(prior);
    let same = BaseResumes::new(vec![doc("a", "rust cv"), doc("b", "python cv")]);
    assert!(settled_note_keys(&ap, &same, &inc).contains(&key()));
    // The other résumé being edited changes nothing for this job; its own being edited does.
    let a_edited = BaseResumes::new(vec![doc("a", "rust cv v2"), doc("b", "python cv")]);
    assert!(settled_note_keys(&ap, &a_edited, &inc).contains(&key()));
    let b_edited = BaseResumes::new(vec![doc("a", "rust cv"), doc("b", "python cv v2")]);
    assert!(!settled_note_keys(&ap, &b_edited, &inc).contains(&key()));
    // …and when this run scored the job against another résumé, that one is compared.
    let moved = vec![FoundJob {
        base_resume_id: Some("a".into()),
        ..incoming(Some("jd")).remove(0)
    }];
    assert!(!settled_note_keys(&ap, &same, &moved).contains(&key()));
}

/// An unscored resurfacing job inherits the prior row's base résumé, so generation and settlement
/// agree on it; a scored one keeps the incoming winner.
#[test]
fn an_unscored_resurface_inherits_the_prior_base_resume() {
    let prior = FoundJob {
        base_resume_id: Some("b".into()),
        ..noted("python cv", Some("jd"))
    };
    let ap = ap(prior);
    let mut unscored = incoming(Some("jd"));
    inherit_prior_base_resumes(&ap, &mut unscored);
    assert_eq!(unscored[0].base_resume_id.as_deref(), Some("b"));
    let mut scored = vec![FoundJob {
        score: Some(70.0),
        base_resume_id: Some("a".into()),
        ..incoming(Some("jd")).remove(0)
    }];
    inherit_prior_base_resumes(&ap, &mut scored);
    assert_eq!(scored[0].base_resume_id.as_deref(), Some("a"));
}
