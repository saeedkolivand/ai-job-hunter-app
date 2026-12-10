//! Required-language detection (#1682): which spoken languages a posting
//! demands, so a job needing one the user does not speak can be folded out of
//! best matches and skipped by automation.
//!
//! Two sources, one answer per job. [`detect::detect`] is a deterministic
//! phrase detector run on every posting at ingest (no AI cost); when the job
//! analysis stage later reads the posting, its structured answer REPLACES the
//! detector's result ([`LanguageSource::Ai`]). Only a `required` entry for a
//! language outside the user's `speaks_languages` flags a job; `nice_to_have`
//! never does.

use serde::{Deserialize, Serialize};

mod answers;
pub mod detect;
mod lexicon;
pub mod postings;

#[cfg(test)]
mod tests;

pub use answers::{note_ai, target_url, AiAnswers};
pub use detect::detect;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Requirement {
    Required,
    NiceToHave,
}

/// One language a posting asks for. `language` is an ISO 639-1 code.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct LanguageRequirement {
    pub language: String,
    /// CEFR level (`B2`, `C1`...) when stated, else `native` / `business` / `fluent`.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub level: Option<String>,
    pub requirement: Requirement,
}

impl LanguageRequirement {
    /// Flat JSON Schema of a list of these, for the job analysis' constrained decoding.
    pub fn list_schema() -> serde_json::Value {
        serde_json::json!({
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "language": { "type": "string" },
                    "level": { "type": "string" },
                    "requirement": { "type": "string", "enum": ["required", "nice_to_have"] },
                },
                "required": ["language", "requirement"],
            },
        })
    }
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum LanguageSource {
    #[default]
    Detector,
    Ai,
}

/// A job's stored language requirements and who produced them.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct JobLanguages {
    pub source: LanguageSource,
    pub items: Vec<LanguageRequirement>,
}

impl JobLanguages {
    pub fn detected(title: &str, text: &str) -> Self {
        Self {
            source: LanguageSource::Detector,
            items: detect(title, text),
        }
    }

    pub fn from_ai(items: Vec<LanguageRequirement>) -> Self {
        Self {
            source: LanguageSource::Ai,
            items: normalize(items),
        }
    }

    /// Codes of the `required` languages the user does not speak. Empty when
    /// `speaks` is empty: the filter is off until the user names a language.
    pub fn unspoken_required(&self, speaks: &[String]) -> Vec<String> {
        if speaks.is_empty() {
            return Vec::new();
        }
        let mut out: Vec<String> = Vec::new();
        for item in self
            .items
            .iter()
            .filter(|i| i.requirement == Requirement::Required)
        {
            let spoken = speaks
                .iter()
                .any(|s| s.eq_ignore_ascii_case(&item.language));
            if !spoken && !out.contains(&item.language) {
                out.push(item.language.clone());
            }
        }
        out
    }
}

/// Clean an untrusted (model-produced) list: lowercase 2-letter codes only,
/// bounded, one entry per language (required wins).
pub fn normalize(items: Vec<LanguageRequirement>) -> Vec<LanguageRequirement> {
    let mut out: Vec<LanguageRequirement> = Vec::new();
    for mut item in items.into_iter().take(20) {
        item.language = item.language.trim().to_ascii_lowercase();
        if item.language.len() != 2 || !item.language.bytes().all(|b| b.is_ascii_lowercase()) {
            continue;
        }
        item.level = item
            .level
            .map(|l| l.trim().chars().take(24).collect::<String>())
            .filter(|l| !l.is_empty());
        match out.iter_mut().find(|o| o.language == item.language) {
            Some(o) if item.requirement == Requirement::Required => *o = item,
            Some(_) => {}
            None => out.push(item),
        }
    }
    out
}

/// Normalize a user-supplied list of spoken languages (ISO 639-1, lowercase,
/// unique, at most 40). Invalid entries are dropped BEFORE the cap.
pub fn normalize_spoken(list: Vec<String>) -> Vec<String> {
    let mut out: Vec<String> = Vec::new();
    for code in list {
        let code = code.trim().to_ascii_lowercase();
        if code.len() == 2 && code.bytes().all(|b| b.is_ascii_lowercase()) && !out.contains(&code) {
            out.push(code);
        }
    }
    out.truncate(40);
    out
}

/// Lenient `deserialize_with` for the model's `languages` answer: a bad entry
/// (unknown requirement word, null language) is dropped, and anything that is
/// not an array reads as "no answer" (`None`) — a metadata field must never fail
/// the analysis parse it rides in. An explicit `[]` stays an answer ("none
/// required"); a nonempty array with no usable entry is no answer.
pub fn lenient_list<'de, D: serde::Deserializer<'de>>(
    d: D,
) -> Result<Option<Vec<LanguageRequirement>>, D::Error> {
    let Some(serde_json::Value::Array(items)) = <Option<serde_json::Value>>::deserialize(d)? else {
        return Ok(None);
    };
    let asked = !items.is_empty();
    let kept: Vec<LanguageRequirement> = items
        .into_iter()
        .filter_map(|v| serde_json::from_value(v).ok())
        .collect();
    Ok((!asked || !kept.is_empty()).then_some(kept))
}
