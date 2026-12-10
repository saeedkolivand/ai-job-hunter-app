//! The live-posting side of [`super`]: the detector result rides on a scraped
//! posting as `languages` (the same flattened-metadata channel as `trust`), and
//! the job list gets a derived `requiresLanguages` per read.

use serde_json::{Map, Value};

use super::{AiAnswers, JobLanguages, LanguageSource};
use crate::scraping::JobPosting;

const KEY: &str = "languages";
/// Derived at read time, never stored on the item.
const DERIVED_KEY: &str = "requiresLanguages";

/// The detector over a posting's title and description — the same two fields the
/// stored found jobs keep, so ingest, refresh and the legacy fallback all read the
/// same text.
pub fn detect_posting(job: &JobPosting) -> JobLanguages {
    JobLanguages::detected(&job.title, job.description.as_deref().unwrap_or(""))
}

/// Attach [`detect_posting`]'s result to a streamed posting. Called from the
/// same funnels as `trust::attach`. Never fails the scrape.
pub fn attach(job: &mut JobPosting) {
    if let Ok(v) = serde_json::to_value(detect_posting(job)) {
        job.extra.insert(KEY.to_string(), v);
    }
}

fn stored(item: &Value) -> Option<JobLanguages> {
    serde_json::from_value(item.get(KEY)?.clone()).ok()
}

/// Record the AI answers stored on `items`, by canonical job key.
pub fn note_ai_items(items: &[Value], out: &mut AiAnswers) {
    let text = |item: &Value, k: &str| {
        item.get(k)
            .and_then(Value::as_str)
            .unwrap_or_default()
            .to_string()
    };
    for item in items {
        let key = crate::scraping::boards::common::canonical_job_key(
            &text(item, "url"),
            &text(item, "title"),
            &text(item, "company"),
        );
        super::note_ai(out, key, stored(item).as_ref());
    }
}

/// Add `requiresLanguages` (codes) to every item that needs a language the user
/// does not speak. A no-op when `speaks` is empty. Items lacking the stored
/// result (cached before this feature) are detected from their text.
pub fn annotate(items: &mut [Value], speaks: &[String]) {
    if speaks.is_empty() {
        return;
    }
    for item in items {
        let text = |k: &str| {
            item.get(k)
                .and_then(Value::as_str)
                .unwrap_or_default()
                .to_string()
        };
        let langs = stored(item)
            .unwrap_or_else(|| JobLanguages::detected(&text("title"), &text("description")));
        let flagged = langs.unspoken_required(speaks);
        if let (false, Some(obj)) = (flagged.is_empty(), item.as_object_mut()) {
            obj.insert(DERIVED_KEY.to_string(), flagged.into());
        }
    }
}

/// Re-detect after the description changed, unless the AI already answered.
pub fn refresh_item(obj: &mut Map<String, Value>, description: &str) {
    let ai = obj
        .get(KEY)
        .and_then(|v| serde_json::from_value::<JobLanguages>(v.clone()).ok())
        .is_some_and(|l| l.source == LanguageSource::Ai);
    if ai {
        return;
    }
    let title = obj.get("title").and_then(Value::as_str).unwrap_or_default();
    if let Ok(v) = serde_json::to_value(JobLanguages::detected(title, description)) {
        obj.insert(KEY.to_string(), v);
    }
}

pub fn set_item(obj: &mut Map<String, Value>, languages: &JobLanguages) {
    if let Ok(v) = serde_json::to_value(languages) {
        obj.insert(KEY.to_string(), v);
    }
}
