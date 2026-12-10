//! Which stored job an AI language answer belongs to (#1682), and which answer
//! decides when several copies of one job disagree.
//!
//! One rule everywhere: for a canonical job key, an AI answer from ANY copy
//! (any autopilot, any postings-cache copy) wins over detector results.

use std::collections::HashMap;

use super::{JobLanguages, LanguageSource};

/// AI answers by canonical job key (`canonical_job_key(url, title, company)`).
pub type AiAnswers = HashMap<String, JobLanguages>;

/// Record `languages` under `key` when it is an AI answer (the first one wins).
pub fn note_ai(out: &mut AiAnswers, key: String, languages: Option<&JobLanguages>) {
    if let Some(l) = languages.filter(|l| l.source == LanguageSource::Ai) {
        out.entry(key).or_insert_with(|| l.clone());
    }
}

/// The stored raw url an answer for `analysed` must be written to, given every
/// stored raw url: the exact match when any row has it, else the one distinct
/// url sharing its normalized key. `None` when nothing matches or the key is
/// ambiguous (distinct postings on a board whose url query is dropped by
/// `normalize_job_url`).
pub fn target_url<'a>(stored: impl IntoIterator<Item = &'a str>, analysed: &str) -> Option<String> {
    let key = crate::applications::normalize_job_url(analysed);
    if key.is_empty() {
        return None;
    }
    let mut same_key: Vec<&str> = Vec::new();
    for url in stored {
        if url == analysed {
            return Some(analysed.to_string());
        }
        if !same_key.contains(&url) && crate::applications::normalize_job_url(url) == key {
            same_key.push(url);
        }
    }
    (same_key.len() == 1).then(|| same_key[0].to_string())
}
