//! Translate a cached brief into another language (`company_research_translate_brief`).
//! ONE provider attempt; the brief came from a third-party site, so it is fenced as DATA
//! and the answer is re-validated slot by slot. Each hook keeps its own `source_url`: the
//! model never sees or returns one.

use std::future::Future;

use serde_json::{json, Value};
use tokio::time::{timeout_at, Instant};

use super::prompts::{translate_prompt, translate_system};
use super::{text, MAX_ITEM_CHARS, MAX_TEXT_CHARS};
use crate::company_contacts::research::{Brief, Hook};
use crate::error::{AppError, AppResult};

pub(in crate::commands::company_research) const TRANSLATE_TOKENS: u32 = 3072;

/// Languages the UI ships, by primary subtag; any other valid code is passed by its code.
fn language_name(code: &str) -> &str {
    match code {
        "en" => "English",
        "de" => "German",
        "fr" => "French",
        "es" => "Spanish",
        "it" => "Italian",
        "pt" => "Portuguese",
        "nl" => "Dutch",
        "pl" => "Polish",
        "sv" => "Swedish",
        "da" => "Danish",
        "no" | "nb" => "Norwegian",
        "fi" => "Finnish",
        "cs" => "Czech",
        "tr" => "Turkish",
        "ru" => "Russian",
        "uk" => "Ukrainian",
        "ar" => "Arabic",
        "fa" => "Persian",
        "hi" => "Hindi",
        "ja" => "Japanese",
        "ko" => "Korean",
        "zh" => "Chinese",
        other => other,
    }
}

fn invalid(what: &str) -> AppError {
    AppError::Validation(what.into())
}

/// A translation may run longer than the source, so each field gets this multiple of its
/// generation cap; past it the whole translation is rejected, never truncated.
const TRANSLATION_SLACK: usize = 2;

/// Scrubbed, normalised text of at most `cap * TRANSLATION_SLACK` chars, else `Validation`.
fn fitted(v: Option<&Value>, cap: usize) -> AppResult<String> {
    let max = cap * TRANSLATION_SLACK;
    let s = text(v, max + 1);
    if s.chars().count() > max {
        return Err(invalid("The translation is too long"));
    }
    Ok(s)
}

/// `item` slots of `raw[key]`: exactly `n` non-blank strings.
fn slots(raw: &Value, key: &str, n: usize, max: usize) -> AppResult<Vec<String>> {
    let a = raw
        .get(key)
        .and_then(Value::as_array)
        .filter(|a| a.len() == n)
        .ok_or_else(|| invalid("The translation does not match the brief"))?;
    let out = a
        .iter()
        .map(|v| fitted(Some(v), max))
        .collect::<AppResult<Vec<_>>>()?;
    if out.iter().any(String::is_empty) {
        return Err(invalid("The translation does not match the brief"));
    }
    Ok(out)
}

fn check(raw: &Value, src: &Brief) -> AppResult<Brief> {
    let summary = fitted(raw.get("summary"), MAX_TEXT_CHARS)?;
    if summary.is_empty() {
        return Err(invalid("The translation has no summary"));
    }
    let list = |k: &str, from: &[String]| slots(raw, k, from.len(), MAX_ITEM_CHARS);
    let hooks = slots(raw, "hooks", src.hooks.len(), MAX_TEXT_CHARS)?;
    Ok(Brief {
        summary,
        products: list("products", &src.products)?,
        customers: list("customers", &src.customers)?,
        tech_stack: list("techStack", &src.tech_stack)?,
        values: list("values", &src.values)?,
        locations: list("locations", &src.locations)?,
        hooks: src
            .hooks
            .iter()
            .zip(hooks)
            .map(|(h, text)| Hook {
                text,
                source_url: h.source_url.clone(),
            })
            .collect(),
    })
}

/// `brief` in `language` (2-3 ASCII letters). `ask(system, user)` is the provider call.
pub(in crate::commands::company_research) async fn translate_brief<F, Fut>(
    brief: &Brief,
    language: &str,
    deadline: Instant,
    ask: F,
) -> AppResult<Brief>
where
    F: FnOnce(String, String) -> Fut,
    Fut: Future<Output = AppResult<Value>>,
{
    let code = language.trim().to_ascii_lowercase();
    if !(2..=3).contains(&code.len()) || !code.chars().all(|c| c.is_ascii_lowercase()) {
        return Err(invalid("Invalid language"));
    }
    let input = json!({
        "summary": brief.summary,
        "products": brief.products,
        "customers": brief.customers,
        "techStack": brief.tech_stack,
        "values": brief.values,
        "locations": brief.locations,
        "hooks": brief.hooks.iter().map(|h| &h.text).collect::<Vec<_>>(),
    });
    let system = translate_system(language_name(&code));
    let raw = timeout_at(deadline, ask(system, translate_prompt(&input)))
        .await
        .map_err(|_| AppError::Timeout("The translation took too long".into()))??;
    check(&raw, brief)
}

#[cfg(test)]
mod tests;
