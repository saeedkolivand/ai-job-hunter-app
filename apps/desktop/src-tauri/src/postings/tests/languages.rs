use super::*;
use crate::language_req::{JobLanguages, LanguageRequirement, LanguageSource, Requirement};

fn ai_dutch() -> JobLanguages {
    JobLanguages::from_ai(vec![LanguageRequirement {
        language: "nl".into(),
        level: None,
        requirement: Requirement::Required,
    }])
}

fn stored(cache: &PostingsCache, id: &str) -> JobLanguages {
    let item = cache.get_all().iter().find(|i| i["id"] == id).unwrap();
    serde_json::from_value(item["languages"].clone()).unwrap()
}

#[test]
fn set_languages_targets_the_matching_url_only() {
    let mut cache = PostingsCache::default();
    cache.add(serde_json::json!({"id": "a", "url": "https://x.example.com/jobs/1", "title": "A"}));
    cache.add(serde_json::json!({"id": "b", "url": "https://x.example.com/jobs/2", "title": "B"}));
    cache.set_languages(
        &crate::applications::normalize_job_url("https://x.example.com/jobs/1"),
        &ai_dutch(),
    );
    assert_eq!(stored(&cache, "a"), ai_dutch());
    assert!(cache.get_all()[1].get("languages").is_none());
}

#[test]
fn an_empty_url_key_matches_nothing() {
    let mut cache = PostingsCache::default();
    cache.add(serde_json::json!({"id": "a", "url": "", "title": "A"}));
    cache.set_languages("", &ai_dutch());
    assert!(cache.get_all()[0].get("languages").is_none());
}

#[test]
fn a_description_update_keeps_an_ai_answer_and_redetects_a_detector_one() {
    let mut cache = PostingsCache::default();
    cache.add(serde_json::json!({"id": "a", "url": "https://x.example.com/jobs/1", "title": "A"}));
    let key = crate::applications::normalize_job_url("https://x.example.com/jobs/1");
    cache.update_description(&key, "Fluent German required.");
    assert_eq!(stored(&cache, "a").source, LanguageSource::Detector);
    assert_eq!(stored(&cache, "a").items.len(), 1);

    cache.set_languages(&key, &ai_dutch());
    cache.update_description(&key, "Fluent German required, truly.");
    assert_eq!(stored(&cache, "a"), ai_dutch());
}

#[test]
fn an_answer_goes_to_the_exact_url_never_to_an_ambiguous_key() {
    let mut cache = PostingsCache::default();
    cache.add(
        serde_json::json!({"id": "a", "url": "https://board.example/jobs?id=1", "title": "A"}),
    );
    cache.add(
        serde_json::json!({"id": "b", "url": "https://board.example/jobs?id=2", "title": "B"}),
    );
    cache.set_languages("https://board.example/jobs?id=1", &ai_dutch());
    assert_eq!(stored(&cache, "a"), ai_dutch());
    assert!(cache.get_all()[1].get("languages").is_none());
    cache.set_languages("https://board.example/jobs?id=9", &ai_dutch());
    assert!(
        cache.get_all()[1].get("languages").is_none(),
        "ambiguous key writes nothing"
    );
}
