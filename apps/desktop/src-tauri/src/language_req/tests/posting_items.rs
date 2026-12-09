use super::*;
use serde_json::json;

#[test]
fn annotate_flags_by_stored_result_and_falls_back_to_the_text() {
    let stored =
        serde_json::to_value(JobLanguages::detected("", "Fluent German required.")).unwrap();
    let mut items = vec![
        json!({ "title": "A", "description": "x", "languages": stored }),
        json!({ "title": "B", "description": "Verhandlungssicheres Niederländisch ist Voraussetzung." }),
        json!({ "title": "C", "description": "German is a plus." }),
    ];
    postings::annotate(&mut items, &["en".to_string()]);
    assert_eq!(items[0]["requiresLanguages"], json!(["de"]));
    assert_eq!(items[1]["requiresLanguages"], json!(["nl"]));
    assert!(items[2].get("requiresLanguages").is_none());

    let mut off = vec![json!({ "title": "A", "description": "Fluent German required." })];
    postings::annotate(&mut off, &[]);
    assert!(off[0].get("requiresLanguages").is_none());
}

#[test]
fn a_description_update_redetects_unless_the_ai_answered() {
    let mut item = json!({ "title": "A" });
    let obj = item.as_object_mut().unwrap();
    postings::refresh_item(obj, "Fluent German required.");
    let first: JobLanguages = serde_json::from_value(obj["languages"].clone()).unwrap();
    assert_eq!(first.source, LanguageSource::Detector);
    assert_eq!(first.items.len(), 1);

    postings::set_item(obj, &JobLanguages::from_ai(vec![]));
    postings::refresh_item(obj, "Fluent German required.");
    let kept: JobLanguages = serde_json::from_value(obj["languages"].clone()).unwrap();
    assert_eq!(kept.source, LanguageSource::Ai);
    assert!(kept.items.is_empty());
}
