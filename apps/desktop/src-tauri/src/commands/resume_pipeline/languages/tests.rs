use super::*;
use crate::language_req::{LanguageRequirement, Requirement};

fn analysis(languages: Option<Vec<LanguageRequirement>>) -> JobAnalysis {
    JobAnalysis {
        languages,
        ..JobAnalysis::default()
    }
}

fn german() -> Vec<LanguageRequirement> {
    vec![LanguageRequirement {
        language: "DE".into(),
        level: None,
        requirement: Requirement::Required,
    }]
}

#[test]
fn an_answer_is_stored_sanitised() {
    let stored = answer(
        &analysis(Some(german())),
        "https://x.example.com/1",
        "Engineer",
        500,
        false,
    )
    .unwrap();
    assert_eq!(stored.items[0].language, "de");
}

#[test]
fn an_empty_answer_is_a_real_answer_but_a_missing_one_is_not() {
    assert!(answer(
        &analysis(Some(vec![])),
        "https://x.example.com/1",
        "Engineer",
        500,
        false
    )
    .is_some());
    assert!(answer(
        &analysis(None),
        "https://x.example.com/1",
        "Engineer",
        500,
        false
    )
    .is_none());
}

#[test]
fn a_degraded_truncated_or_urlless_run_stores_nothing() {
    let a = analysis(Some(german()));
    assert!(
        answer(&a, "https://x.example.com/1", "Engineer", 500, true).is_none(),
        "degraded"
    );
    assert!(
        answer(
            &a,
            "https://x.example.com/1",
            "Engineer",
            JOB_CAP + 1,
            false
        )
        .is_none(),
        "truncated at JOB_CAP"
    );
    assert!(
        answer(&a, "  ", "Engineer", 500, false).is_none(),
        "pasted posting"
    );
}

/// The model's answer arrives through the lenient parse: a bad entry never fails the analysis.
#[test]
fn a_malformed_languages_answer_never_fails_the_analysis_parse() {
    let parse = |json: &str| serde_json::from_str::<JobAnalysis>(json).unwrap().languages;
    assert_eq!(parse("{}"), None);
    assert_eq!(parse(r#"{"languages": null}"#), None);
    assert_eq!(parse(r#"{"languages": []}"#), Some(vec![]));
    assert_eq!(parse(r#"{"languages": "de"}"#), None);
    // #1686 #11: a nonempty array whose every entry is invalid is no answer, not `[]`.
    assert_eq!(
        parse(r#"{"languages":[{"language":"de","requirement":"mandatory"}]}"#),
        None
    );
    let mixed = parse(
        r#"{"roleTitle":"x","languages":[
            {"language":"de","requirement":"Required"},
            {"language":"de","requirement":"mandatory"},
            {"language":null,"requirement":"required"},
            {"language":"nl","level":"C1","requirement":"required"}]}"#,
    )
    .unwrap();
    assert_eq!(mixed.len(), 1, "only the well-formed entry survives");
    assert_eq!(mixed[0].language, "nl");
}

/// #1686 #5: a well-formed entry whose language is not a 2-letter code is unusable.
#[test]
fn an_answer_with_only_unusable_entries_keeps_the_detector() {
    let unusable = vec![LanguageRequirement {
        language: "German".into(),
        level: None,
        requirement: Requirement::Required,
    }];
    let url = "https://x.example.com/1";
    assert!(answer(
        &analysis(Some(unusable.clone())),
        url,
        "Engineer",
        500,
        false
    )
    .is_none());
    let mixed = answer(
        &analysis(Some([unusable, german()].concat())),
        url,
        "Engineer",
        500,
        false,
    )
    .unwrap();
    assert_eq!(
        mixed.items.len(),
        1,
        "valid entries of a mixed array survive"
    );
}

/// #1686 #6: the model never reads the title, so a title-required language survives an
/// AI "none required"; nice-to-have title mentions are not added.
#[test]
fn a_title_required_language_survives_the_ai_answer() {
    let url = "https://x.example.com/1";
    let kept = answer(
        &analysis(Some(vec![])),
        url,
        "Sales Manager (German native speaker)",
        500,
        false,
    )
    .unwrap();
    assert_eq!(kept.source, crate::language_req::LanguageSource::Ai);
    assert_eq!(kept.items.len(), 1);
    assert_eq!(kept.items[0].language, "de");
    assert_eq!(kept.items[0].requirement, Requirement::Required);
    let none = answer(&analysis(Some(vec![])), url, "Engineer", 500, false).unwrap();
    assert!(none.items.is_empty());
}
