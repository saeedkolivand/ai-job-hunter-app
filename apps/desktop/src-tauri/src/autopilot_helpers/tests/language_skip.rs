//! Automation never spends an AI note on a job the user cannot take (#1682).

use std::collections::HashSet;

use crate::autopilot::tests::support::found_job_full;
use crate::autopilot_helpers::skip_language_flagged;
use crate::language_req::{AiAnswers, JobLanguages, LanguageRequirement, Requirement};

fn job(url: &str, description: &str) -> crate::autopilot::FoundJob {
    let mut j = found_job_full(url, "Engineer", "Acme", 1);
    j.description = Some(description.into());
    j.languages = Some(JobLanguages::detected("Engineer", description));
    j
}

fn key(j: &crate::autopilot::FoundJob) -> String {
    crate::scraping::boards::common::canonical_job_key(&j.url, &j.title, &j.company)
}

#[test]
fn only_jobs_requiring_an_unspoken_language_are_skipped() {
    let german = job("https://x.example.com/1", "Fließend Deutsch erforderlich.");
    let nice = {
        let mut j = job("https://x.example.com/2", "German is a plus.");
        j.company = "Other".into();
        j
    };
    let mut skipped = HashSet::new();
    skip_language_flagged(
        &mut skipped,
        &[german.clone(), nice.clone()],
        &["en".to_string()],
        &AiAnswers::new(),
    );
    assert!(skipped.contains(&key(&german)));
    assert!(!skipped.contains(&key(&nice)));

    let mut off = HashSet::new();
    skip_language_flagged(
        &mut off,
        std::slice::from_ref(&german),
        &[],
        &AiAnswers::new(),
    );
    assert!(off.is_empty(), "empty preference = filter off");
    skip_language_flagged(
        &mut off,
        std::slice::from_ref(&german),
        &["de".to_string()],
        &AiAnswers::new(),
    );
    assert!(
        off.is_empty(),
        "a language the user speaks is never skipped"
    );
}

fn ai(language: &str) -> JobLanguages {
    JobLanguages::from_ai(vec![LanguageRequirement {
        language: language.into(),
        level: None,
        requirement: Requirement::Required,
    }])
}

/// #1686 #4: a stored AI answer overrides the fresh detector result, in both directions.
#[test]
fn a_stored_ai_answer_overrides_the_fresh_detector_result_both_ways() {
    let speaks = ["en".to_string()];
    // Fresh detection says German is required; the AI earlier cleared it: not skipped.
    let flagged = job("https://x.example.com/1", "Fließend Deutsch erforderlich.");
    let mut answers = AiAnswers::new();
    answers.insert(key(&flagged), ai_none());
    let mut skipped = HashSet::new();
    skip_language_flagged(
        &mut skipped,
        std::slice::from_ref(&flagged),
        &speaks,
        &answers,
    );
    assert!(
        skipped.is_empty(),
        "AI clearance wins: the stale note may regenerate"
    );

    // Fresh detection finds nothing; the AI earlier found German required: skipped.
    let mut clean = job("https://x.example.com/2", "Great team.");
    clean.company = "Other".into();
    answers.insert(key(&clean), ai("de"));
    skip_language_flagged(
        &mut skipped,
        std::slice::from_ref(&clean),
        &speaks,
        &answers,
    );
    assert!(
        skipped.contains(&key(&clean)),
        "AI requirement wins over an empty detection"
    );
}

fn ai_none() -> JobLanguages {
    JobLanguages::from_ai(vec![])
}
