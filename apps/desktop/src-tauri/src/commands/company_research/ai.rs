//! The two AI calls of a research run, each ONE provider attempt (no retry, no
//! re-ask) through the same provider choice as the contact lookup's name step:
//!
//! 1. **brief**: the fetched company pages -> what the company does, customers,
//!    tech stack, values, locations and 2-3 email hooks.
//! 2. **fit**: that brief and the open roles compared with the user's résumé.
//!
//! Page text, the brief derived from it and role titles are untrusted (OWASP
//! LLM01): they are fenced as DATA with the shared neutralizer, the model has
//! no tools or URLs, and answers are re-validated here. A hook's `source_url`
//! comes from the page INDEX the model cites, never from model output, and a
//! hook survives only when its distinctive words are on that page. An overlap
//! survives only when its quote is literally in the résumé. Email addresses and
//! phone numbers are scrubbed from every answer (ADR-011). Neither
//! page text, résumé nor model output is ever logged.

use std::future::Future;
use std::sync::LazyLock;

use regex::Regex;
use serde_json::Value;
use tokio::time::{timeout_at, Instant};

use crate::commands::page_text_ai::{capped_pages, contains_words, norm};
use crate::company_contacts::lookup::PageText;
use crate::company_contacts::research::{
    Brief, Fit, Hook, ResearchWarning as Warning, ResearchWarningCode as W, Role,
};
use crate::error::AppResult;
use crate::observability::sanitize_reason;

mod checks;
mod prompts;
mod translate;
use checks::{fit_language_fix, in_company_voice};
use prompts::{brief_prompt, fit_prompt, BRIEF_SYSTEM, FIT_SYSTEM};
pub(super) use translate::{translate_brief, TRANSLATE_TOKENS};

/// Output caps (reasoning tokens count against them, hence the low effort too).
pub(super) const BRIEF_TOKENS: u32 = 2048;
pub(super) const FIT_TOKENS: u32 = 1024;
const MAX_PAGES: usize = 7;
const PAGE_CAP: usize = 6 * 1024;
const MAX_ITEMS: usize = 10;
const MAX_HOOKS: usize = 3;
const MAX_ITEM_CHARS: usize = 200;
const MAX_TEXT_CHARS: usize = 600;
/// Shortest résumé quote that can back an overlap.
const MIN_QUOTE: usize = 8;

/// A résumé chosen for the fit step.
pub(super) struct Resume {
    pub id: String,
    pub text: String,
}

/// The pages the model sees (see [`capped_pages`]); a hook cites an index into this list.
fn shown(pages: &[PageText]) -> Vec<(&str, String)> {
    capped_pages(pages, MAX_PAGES, PAGE_CAP)
}

static EMAIL_RE: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+").expect("static regex"));
static PHONE_RE: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"\+?\(?\d[\d\s().\-/]{6,}\d").expect("static regex"));

/// A local number without area code (`555-0123`); `2015-2020` (4+4) is not one.
static LOCAL_PHONE_RE: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"^\(?\d{3}\)?[\s.\-]\d{4}$").expect("static regex"));

/// ADR-011: research is about the company, so email addresses and phone numbers
/// are removed from anything the model wrote, whatever the prompt said.
fn scrub_contact_data(s: &str) -> String {
    let s = EMAIL_RE.replace_all(s, " ");
    let s = PHONE_RE.replace_all(&s, |m: &regex::Captures| {
        let digits = m[0].chars().filter(char::is_ascii_digit).count();
        if digits >= 9 || LOCAL_PHONE_RE.is_match(&m[0]) {
            " ".to_string()
        } else {
            m[0].to_string()
        }
    });
    s.into_owned()
}

fn text(v: Option<&Value>, max: usize) -> String {
    let s = scrub_contact_data(v.and_then(Value::as_str).unwrap_or_default());
    s.split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .chars()
        .take(max)
        .collect()
}

/// A JSON array of strings: non-strings and blanks dropped, each clamped.
fn strings(v: Option<&Value>, max_items: usize, max_chars: usize) -> Vec<String> {
    v.and_then(Value::as_array)
        .into_iter()
        .flatten()
        .map(|x| text(Some(x), max_chars))
        .filter(|s| !s.is_empty())
        .take(max_items)
        .collect()
}

/// A page number as models write it: `1`, `1.0` or `"1"`.
fn page_index(v: &Value) -> Option<usize> {
    match v {
        Value::Number(n) => n.as_u64().map(|n| n as usize).or_else(|| {
            n.as_f64()
                .filter(|f| f.fract() == 0.0 && *f >= 0.0 && *f < 1e6)
                .map(|f| f as usize)
        }),
        Value::String(s) => s.trim().parse().ok(),
        _ => None,
    }
}

/// Lowercase words only: punctuation, bullets and spacing differences vanish.
fn fold_words(s: &str) -> String {
    let spaced: String = s
        .chars()
        .map(|c| if c.is_alphanumeric() { c } else { ' ' })
        .collect();
    norm(&spaced)
}

/// Distinctive (5+ char) words of a hook that the cited page also contains as
/// whole words: a hook is kept when at least two of them (or its only one) do.
fn grounded(hook: &str, page: &str) -> bool {
    let page = fold_words(page);
    let hook = fold_words(hook);
    let mut words: Vec<&str> = hook.split(' ').filter(|w| w.chars().count() >= 5).collect();
    words.sort_unstable();
    words.dedup();
    let hits = words.iter().filter(|w| contains_words(&page, w)).count();
    hits >= words.len().min(2) && hits > 0
}

fn parse_brief(raw: &Value, pages: &[(&str, String)]) -> Option<Brief> {
    let summary = text(raw.get("summary"), MAX_TEXT_CHARS);
    if summary.is_empty() {
        return None;
    }
    let list = |k| strings(raw.get(k), MAX_ITEMS, MAX_ITEM_CHARS);
    let hooks = raw
        .get("hooks")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .filter_map(|h| {
            let (url, page_text) = pages.get(page_index(h.get("page")?)?)?;
            let text = text(h.get("text"), MAX_TEXT_CHARS);
            (!text.is_empty() && !in_company_voice(&text) && grounded(&text, page_text)).then(
                || Hook {
                    text,
                    source_url: (*url).to_string(),
                },
            )
        })
        .take(MAX_HOOKS)
        .collect();
    Some(Brief {
        summary,
        products: list("products"),
        customers: list("customers"),
        tech_stack: list("techStack"),
        values: list("values"),
        locations: list("locations"),
        hooks,
    })
}

/// The claimed `point` is what the `quote` shows: its distinctive words are in
/// the quote (a point of only short words, like `Go`, must appear whole).
fn point_in_quote(point: &str, quote: &str) -> bool {
    let (point, quote) = (fold_words(point), fold_words(quote));
    if point.split(' ').any(|w| w.chars().count() >= 5) {
        grounded(&point, &quote)
    } else {
        contains_words(&quote, &point)
    }
}

/// An overlap is `{"point","quote"}`; it survives only when the quote is
/// literally in the résumé (words-normalised), so no skill the résumé does not
/// show can be claimed. A bare string has no quote and is dropped.
fn grounded_overlaps(v: Option<&Value>, resume: &str) -> Vec<String> {
    let resume = fold_words(resume);
    v.and_then(Value::as_array)
        .into_iter()
        .flatten()
        .filter_map(|o| {
            let point = text(o.get("point"), MAX_TEXT_CHARS);
            let quote = fold_words(o.get("quote")?.as_str()?);
            (!point.is_empty()
                && quote.len() >= MIN_QUOTE
                && contains_words(&resume, &quote)
                && point_in_quote(&point, &quote))
            .then_some(point)
        })
        .take(8)
        .collect()
}

fn parse_fit(raw: &Value, resume: &Resume) -> Option<Fit> {
    let fit = Fit {
        overlaps: grounded_overlaps(raw.get("overlaps"), &resume.text),
        gaps: strings(raw.get("gaps"), 8, MAX_TEXT_CHARS),
        angle: text(raw.get("angle"), MAX_TEXT_CHARS),
        resume_id: resume.id.clone(),
    };
    let empty = fit.overlaps.is_empty() && fit.gaps.is_empty() && fit.angle.is_empty();
    (!empty).then_some(fit)
}

/// Run one attempt: `ask(system, user)` is the provider call (`None` = no
/// provider configured). The three failure shapes map to the given codes.
async fn attempt<F, Fut, T>(
    deadline: Instant,
    ask: Option<F>,
    prompt: (&str, String),
    codes: (W, W, W),
    parse: impl FnOnce(&Value) -> Option<T>,
) -> (Option<T>, Vec<Warning>)
where
    F: FnOnce(String, String) -> Fut,
    Fut: Future<Output = AppResult<Value>>,
{
    let (no_provider, timed_out, failed) = codes;
    let Some(ask) = ask else {
        return (None, vec![Warning::new(no_provider)]);
    };
    if Instant::now() >= deadline {
        return (None, vec![Warning::new(timed_out)]);
    }
    match timeout_at(deadline, ask(prompt.0.to_string(), prompt.1)).await {
        Ok(Ok(raw)) => match parse(&raw) {
            Some(v) => (Some(v), Vec::new()),
            None => (None, vec![Warning::new(failed).detail("unexpected answer")]),
        },
        Ok(Err(e)) => (
            None,
            vec![Warning::new(failed).detail(sanitize_reason(&e.to_string()))],
        ),
        Err(_) => (None, vec![Warning::new(timed_out)]),
    }
}

/// The company brief over the fetched `pages`. No readable page = no call, no warning.
pub(super) async fn brief<F, Fut>(
    pages: &[PageText],
    company: &str,
    deadline: Instant,
    ask: Option<F>,
) -> (Option<Brief>, Vec<Warning>)
where
    F: FnOnce(String, String) -> Fut,
    Fut: Future<Output = AppResult<Value>>,
{
    let shown = shown(pages);
    if shown.is_empty() {
        return (None, Vec::new());
    }
    attempt(
        deadline,
        ask,
        (BRIEF_SYSTEM, brief_prompt(&shown, company)),
        (W::BriefNoProvider, W::BriefTimedOut, W::BriefFailed),
        |raw| parse_brief(raw, &shown),
    )
    .await
}

/// The brief and `roles` compared with the résumé. No résumé = no call. When
/// the answer is confidently in another language than the résumé, ask once more
/// with the language named; the retry's result is kept whatever it says.
pub(super) async fn fit<F, Fut>(
    brief: &Brief,
    roles: &[Role],
    resume: Option<&Resume>,
    deadline: Instant,
    mut ask: Option<F>,
) -> (Option<Fit>, Vec<Warning>)
where
    F: FnMut(String, String) -> Fut,
    Fut: Future<Output = AppResult<Value>>,
{
    let Some(resume) = resume.filter(|r| !r.text.trim().is_empty()) else {
        return (None, vec![Warning::new(W::FitNoResume)]);
    };
    let prompt = fit_prompt(brief, roles, &resume.text);
    let codes = (W::FitNoProvider, W::FitTimedOut, W::FitFailed);
    let parse = |raw: &Value| parse_fit(raw, resume);
    let first = attempt(
        deadline,
        ask.as_mut(),
        (FIT_SYSTEM, prompt.clone()),
        codes,
        parse,
    )
    .await;
    let Some(language) = first
        .0
        .as_ref()
        .and_then(|f| fit_language_fix(&resume.text, f))
    else {
        return first;
    };
    let system = format!(
        "{FIT_SYSTEM}
Write in {language}."
    );
    let retry = attempt(deadline, ask.as_mut(), (&system, prompt), codes, parse).await;
    if retry.0.is_some() {
        retry
    } else {
        first
    }
}

#[cfg(test)]
mod tests;
