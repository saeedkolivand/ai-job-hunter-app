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
            .filter(|t| !t.is_empty() && !NUMBER_RE.is_match(t))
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
