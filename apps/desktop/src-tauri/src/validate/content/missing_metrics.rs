//! `missingMetrics`: the experience bullets of a generated résumé that state no
//! number, so the user can answer each with an achievement fact. Generation never
//! invents the number itself. Role entries come from the same
//! [`section_blocks`] parse every grounding check uses.

use std::sync::LazyLock;

use regex::Regex;
use serde::Serialize;

use crate::documents::evidence::{split_entry, SectionKind};
use crate::export::types::LineKind;

use super::factual::section_blocks;
use super::Analysis;

/// At most this many flagged bullets per role entry.
pub const MAX_MISSING_PER_ROLE: usize = 2;
/// At most this many flagged bullets in the whole document.
pub const MAX_MISSING_TOTAL: usize = 6;

/// A bullet with no digit (any Unicode decimal digit) and no percent sign.
static NUMBER_RE: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"\p{Nd}|[%\u{FF05}\u{066A}]").expect("static regex"));

/// Dates, not results: a quarter token, or a 19xx/20xx year only in date context (after
/// a date preposition, next to a month name, or in a range), so "Served 2000 customers"
/// keeps its count. Stripped before the digit test; version/tech digits (Python 3, S3,
/// OAuth2) still count, biasing towards false negatives.
static DATE_RE: LazyLock<Regex> = LazyLock::new(|| {
    const YEAR: &str = r"(?:19|20)\d{2}";
    const MONTH: &str = r"(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?";
    let pattern = format!(
        r"(?i)\bQ[1-4]\b|\b(?:in|since|from|until|till|by|during|through|to)\s+{YEAR}\b|\b{MONTH}\s+{YEAR}\b|\b{YEAR}\s+{MONTH}|\b{YEAR}\s*[-\u2013\u2014]\s*(?:{YEAR}|present|now|current|today)\b"
    );
    Regex::new(&pattern).expect("static regex")
});

/// At most this many words before a leading colon make a bullet a label line.
const MAX_LABEL_WORDS: usize = 3;

/// `Tech: Rust, Docker` / `Languages: Python`: a short leading label, not a result.
fn is_label_line(text: &str) -> bool {
    text.split_once(':')
        .is_some_and(|(label, _)| (1..=MAX_LABEL_WORDS).contains(&label.split_whitespace().count()))
}

fn states_no_number(text: &str) -> bool {
    !is_label_line(text) && !NUMBER_RE.is_match(&DATE_RE.replace_all(text, " "))
}

/// One experience bullet that states no number, with the role it sits under.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MissingMetric {
    /// Best-effort from the role entry's header; `None` when it cannot be told.
    pub company: Option<String>,
    pub title: Option<String>,
    /// The role entry's header line, as written.
    pub role_line: String,
    pub bullet: String,
}

/// Document order, capped per role and in total. Empty for anything but a résumé
/// (the caller only runs it on one).
pub(super) fn missing_metrics(ctx: &Analysis) -> Vec<MissingMetric> {
    let non_empty = |s: String| Some(s.trim().to_string()).filter(|s| !s.is_empty());
    let mut out = Vec::new();
    let experience = ctx
        .generated_sections
        .iter()
        .filter(|s| s.kind == SectionKind::Experience);
    for block in experience.flat_map(section_blocks) {
        let (company, title, _) = split_entry(block.header);
        let (company, title) = (non_empty(company), non_empty(title));
        let flagged = block
            .body
            .iter()
            .filter(|l| matches!(l.kind, LineKind::Bullet))
            .map(|l| l.text.trim())
            .filter(|t| !t.is_empty() && states_no_number(t))
            .take(MAX_MISSING_PER_ROLE);
        for bullet in flagged {
            if out.len() == MAX_MISSING_TOTAL {
                return out;
            }
            out.push(MissingMetric {
                company: company.clone(),
                title: title.clone(),
                role_line: block.header.text.trim().to_string(),
                bullet: bullet.to_string(),
            });
        }
    }
    out
}
