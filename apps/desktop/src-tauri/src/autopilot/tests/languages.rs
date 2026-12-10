//! Required-language storage (#1682): the AI answer replaces the detector's, a re-surfaced or
//! re-described row keeps it, legacy rows are backfilled once, and the pass is cheap.

use super::support::*;
use crate::autopilot::FoundJob;
use crate::language_req::{JobLanguages, LanguageRequirement, LanguageSource, Requirement};

fn ai(language: &str) -> JobLanguages {
    JobLanguages::from_ai(vec![LanguageRequirement {
        language: language.into(),
        level: None,
        requirement: Requirement::Required,
    }])
}

fn url_key(url: &str) -> String {
    crate::applications::normalize_job_url(url)
}

#[test]
fn set_job_languages_hits_every_matching_row_across_autopilots_only() {
    let (_temp, store) = temp_store();
    let a = create_ap(&store, "A", "linkedin", 0.0, "manual");
    let b = create_ap(&store, "B", "linkedin", 0.0, "manual");
    record(
        &store,
        &a.id,
        1,
        vec![
            found_job("https://x.example.com/jobs/1", 1),
            found_job("https://x.example.com/jobs/2", 1),
        ],
    );
    record(
        &store,
        &b.id,
        1,
        vec![found_job("https://x.example.com/jobs/1", 1)],
    );

    let changed = store.set_job_languages("https://x.example.com/jobs/1", &ai("de"));
    assert_eq!(changed, 2, "both autopilots' copies, not the other posting");

    let hit = |id: &str, url: &str| {
        let ap = store.get(id).unwrap();
        ap.found_jobs
            .iter()
            .find(|j| j.url == url)
            .unwrap()
            .languages
            .clone()
    };
    assert_eq!(hit(&a.id, "https://x.example.com/jobs/1"), Some(ai("de")));
    assert_eq!(hit(&b.id, "https://x.example.com/jobs/1"), Some(ai("de")));
    assert_ne!(hit(&a.id, "https://x.example.com/jobs/2"), Some(ai("de")));
    // Same answer again changes nothing.
    assert_eq!(
        store.set_job_languages("https://x.example.com/jobs/1", &ai("de")),
        0
    );
}

#[test]
fn an_empty_normalized_url_matches_nothing() {
    let (_temp, store) = temp_store();
    let ap = create_ap(&store, "A", "linkedin", 0.0, "manual");
    record(&store, &ap.id, 1, vec![found_job("", 1)]);
    assert_eq!(store.set_job_languages("", &ai("de")), 0);
}

#[test]
fn an_ai_answer_survives_a_resurface_and_a_description_update_but_the_detector_follows() {
    let (_temp, store) = temp_store();
    let ap = create_ap(&store, "A", "linkedin", 0.0, "manual");
    let url = "https://x.example.com/jobs/9";
    let mut detector_job = found_job(url, 1);
    detector_job.languages = Some(JobLanguages::detected("Engineer", ""));
    record(&store, &ap.id, 1, vec![detector_job]);

    // Detector-sourced: a described re-surface and a description correction both re-detect.
    let mut resurfaced = found_job(url, 2);
    resurfaced.description = Some("Fluent German required.".into());
    resurfaced.languages = Some(JobLanguages::detected(
        "Engineer",
        "Fluent German required.",
    ));
    record(&store, &ap.id, 2, vec![resurfaced.clone()]);
    let stored = store.get(&ap.id).unwrap().found_jobs[0]
        .languages
        .clone()
        .unwrap();
    assert_eq!(stored.source, LanguageSource::Detector);
    assert_eq!(stored.items.len(), 1);

    // The AI answers "nothing required": a later re-surface must not bring the detector back.
    store.set_job_languages(url, &JobLanguages::from_ai(vec![]));
    record(&store, &ap.id, 3, vec![resurfaced]);
    let kept = store.get(&ap.id).unwrap().found_jobs[0]
        .languages
        .clone()
        .unwrap();
    assert_eq!(kept.source, LanguageSource::Ai);
    assert!(kept.items.is_empty());

    let same = crate::autopilot::ResolvedIdentity {
        title: "Engineer".into(),
        company: "Acme".into(),
        url: url.into(),
        external_id: None,
    };
    store.update_found_job_descriptions(
        &url_key(url),
        Some("Fluent German required, always."),
        &same,
    );
    let after = store.get(&ap.id).unwrap().found_jobs[0]
        .languages
        .clone()
        .unwrap();
    assert_eq!(
        after.source,
        LanguageSource::Ai,
        "a description edit does not undo the AI answer"
    );
}

#[test]
fn rows_written_before_the_field_are_backfilled_once_on_load() {
    let temp = tempfile::TempDir::new().unwrap();
    let url = "https://x.example.com/jobs/legacy";
    {
        let store = crate::autopilot::AutopilotStore::new(&temp.path().to_path_buf());
        let ap = create_ap(&store, "A", "linkedin", 0.0, "manual");
        let mut legacy = found_job(url, 1);
        legacy.description = Some("Fließende Deutschkenntnisse erforderlich.".into());
        legacy.languages = None;
        record(&store, &ap.id, 1, vec![legacy]);
    }
    // A fresh process (no cache): the load fills the field and persists it.
    let store = crate::autopilot::AutopilotStore::new(&temp.path().to_path_buf());
    let first = store.list()[0].found_jobs[0]
        .languages
        .clone()
        .expect("backfilled");
    assert_eq!(first.items.len(), 1);
    // Read the row straight from the database: no `load()`, so no backfill can mask a
    // migration that stopped writing its result.
    let store = crate::autopilot::AutopilotStore::new(&temp.path().to_path_buf());
    let rows = store
        .found_jobs_db
        .as_ref()
        .expect("found-jobs db")
        .lock()
        .load_all()
        .expect("readable");
    let stored = rows
        .values()
        .next()
        .and_then(|jobs| jobs.first())
        .expect("row");
    assert_eq!(stored.languages, Some(first), "persisted, not recomputed");
}

/// Timing for the one-time backfill of a 4000-job store (printed, loosely bounded).
#[test]
fn backfilling_four_thousand_jobs_is_fast() {
    let paragraph = "We build payments software with a friendly team. You will own services end to end, \
        work with Kubernetes and Go, and review code. We offer remote work, learning budget and a great \
        team. Fluent English is required. German is a plus. Our German office hosts offsites twice a year. ";
    let mut map = std::collections::HashMap::new();
    let mut ap = autopilot_fixture();
    ap.found_jobs = (0..4000)
        .map(|n| FoundJob {
            description: Some(paragraph.repeat(12)),
            ..found_job(&format!("https://x.example.com/{n}"), 1)
        })
        .collect();
    map.insert(ap.id.clone(), ap);
    let started = std::time::Instant::now();
    assert!(super::super::languages::backfill_languages(&mut map));
    let backfill = started.elapsed();
    let speaks = vec!["en".to_string()];
    let started = std::time::Instant::now();
    let flagged: usize = map
        .values()
        .flat_map(|a| &a.found_jobs)
        .map(|j| j.unspoken_required(&speaks).len())
        .sum();
    let steady = started.elapsed();
    eprintln!("backfill 4000 jobs: {backfill:?}; steady-state list enrichment: {steady:?}");
    assert_eq!(flagged, 0);
    assert!(backfill.as_secs() < 30 && steady.as_millis() < 500);
}

/// #1686 #0: two postings whose urls normalize to one key (a board whose query is dropped)
/// never receive each other's answer.
#[test]
fn an_answer_goes_to_the_exact_url_and_never_to_an_ambiguous_key() {
    let (_temp, store) = temp_store();
    let a = create_ap(&store, "A", "linkedin", 0.0, "manual");
    let b = create_ap(&store, "B", "linkedin", 0.0, "manual");
    let (one, two) = (
        "https://board.example/jobs?id=1",
        "https://board.example/jobs?id=2",
    );
    assert_eq!(
        url_key(one),
        url_key(two),
        "the premise: one normalized key"
    );
    record(
        &store,
        &a.id,
        1,
        vec![found_job_full(one, "Engineer A", "Acme", 1)],
    );
    record(
        &store,
        &b.id,
        1,
        vec![found_job_full(two, "Engineer B", "Acme", 1)],
    );

    assert_eq!(store.set_job_languages(one, &ai("de")), 1, "exact url only");
    let langs = |id: &str| store.get(id).unwrap().found_jobs[0].languages.clone();
    assert_eq!(langs(&a.id), Some(ai("de")));
    assert_ne!(langs(&b.id), Some(ai("de")));

    // No exact row and two distinct urls share the key: ambiguous, nothing written.
    assert_eq!(
        store.set_job_languages("https://board.example/jobs?id=3", &ai("fr")),
        0
    );
}

/// #1686 #1: a title-only change re-detects a detector result; an AI answer is untouched.
#[test]
fn a_title_only_change_redetects_unless_the_ai_answered() {
    let (_temp, store) = temp_store();
    let ap = create_ap(&store, "A", "linkedin", 0.0, "manual");
    let (plain, ai_url) = (
        "https://x.example.com/jobs/t1",
        "https://x.example.com/jobs/t2",
    );
    record(
        &store,
        &ap.id,
        1,
        vec![found_job(plain, 1), found_job(ai_url, 1)],
    );
    store.set_job_languages(ai_url, &JobLanguages::from_ai(vec![]));
    let retitled = |url: &str| {
        let mut j = found_job(url, 2);
        j.title = "Sales Manager (German native speaker)".into();
        j
    };
    record(&store, &ap.id, 2, vec![retitled(plain), retitled(ai_url)]);
    let jobs = store.get(&ap.id).unwrap().found_jobs;
    let of = |u: &str| {
        jobs.iter()
            .find(|j| j.url == u)
            .unwrap()
            .languages
            .clone()
            .unwrap()
    };
    assert_eq!(of(plain).items.len(), 1, "title now requires German");
    assert_eq!(of(plain).source, LanguageSource::Detector);
    assert_eq!(
        of(ai_url),
        JobLanguages::from_ai(vec![]),
        "the AI answer stays"
    );
}
