//! Required-language filter (#1682): a cluster needing a language the user does not speak leaves
//! best matches; nice-to-have never does; an empty preference turns the filter off.

use super::*;
use crate::language_req::{JobLanguages, LanguageRequirement, Requirement};

fn with_description(url: &str, description: &str) -> FoundJob {
    FoundJob {
        description: Some(description.into()),
        ..job(
            url,
            "Backend Engineer",
            "Acme",
            Some(MATCH_TIER_COVERAGE_HIGH + 20.0),
            ScoreSource::Keyword,
        )
    }
}

fn run(job: FoundJob, speaks: &[&str]) -> usize {
    let ap = autopilot("a", AutopilotStatus::Active, vec![job]);
    let speaks: Vec<String> = speaks.iter().map(|s| s.to_string()).collect();
    compute_best_matches(&[ap], &no_tombstones(), &[], &no_dismissed(), &speaks)
        .matches
        .len()
}

#[test]
fn a_required_unspoken_language_excludes_the_job() {
    let j = with_description(
        "https://x.example.com/1",
        "Fließend Deutsch ist erforderlich.",
    );
    assert_eq!(run(j.clone(), &["en"]), 0);
    assert_eq!(
        run(j.clone(), &["en", "de"]),
        1,
        "speaking it keeps the job"
    );
    assert_eq!(run(j, &[]), 1, "empty preference = filter off");
}

#[test]
fn nice_to_have_never_excludes() {
    let j = with_description("https://x.example.com/2", "German is a plus.");
    assert_eq!(run(j, &["en"]), 1);
}

#[test]
fn the_ai_answer_overrides_the_detector_both_ways() {
    let mut false_positive =
        with_description("https://x.example.com/3", "Fluent German is required.");
    false_positive.languages = Some(JobLanguages::from_ai(vec![]));
    assert_eq!(
        run(false_positive, &["en"]),
        1,
        "AI says none required: kept"
    );

    let mut missed = with_description("https://x.example.com/4", "Join our team.");
    missed.languages = Some(JobLanguages::from_ai(vec![LanguageRequirement {
        language: "nl".into(),
        level: None,
        requirement: Requirement::Required,
    }]));
    assert_eq!(
        run(missed, &["en"]),
        0,
        "AI found a requirement the detector missed"
    );
}

#[test]
fn a_flagged_copy_takes_its_cluster_out() {
    let flagged = with_description(
        "https://a.example.com/job/1",
        "Fließend Deutsch erforderlich.",
    );
    let bare = FoundJob {
        description: None,
        ..job(
            "https://b.example.com/job/1",
            "Backend Engineer",
            "Acme",
            Some(MATCH_TIER_COVERAGE_HIGH + 20.0),
            ScoreSource::Keyword,
        )
    };
    let ap = autopilot("a", AutopilotStatus::Active, vec![flagged, bare]);
    let out = compute_best_matches(
        &[ap],
        &no_tombstones(),
        &[],
        &no_dismissed(),
        &["en".to_string()],
    );
    assert!(out.matches.is_empty());
}
