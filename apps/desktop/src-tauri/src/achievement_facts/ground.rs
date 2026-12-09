//! Ground the factual validators on the user's facts, per role. A fact is
//! inserted as a bullet at the end of the source role block, inside the
//! Experience section, whose header (or the date line under it) names its
//! company and, when it has one, its job title, so it is evidence for THAT role
//! only; a fact whose role cannot be found is not grounded anywhere. The TS mirror (`groundedSource` in
//! `packages/prompts/src/generate/resume/achievement-facts.ts`) implements the
//! same rules and is pinned against the same vectors.

use std::collections::BTreeMap;

use std::ops::Range;

use super::{contains_word, MIN_COMPANY_CHARS};
use crate::documents::evidence::{classify_section, SectionKind};
use crate::export::parser::parse_resume;
use crate::export::types::LineKind;

/// A header line is short; a longer line naming the company is prose (a summary).
const HEADER_MAX_CHARS: usize = 120;
const BULLET_MARKERS: [char; 6] = ['-', '•', '*', '–', '·', '▪'];

/// True when `company` (at least [`MIN_COMPANY_CHARS`] chars) occurs in `text` as a whole
/// word, case-insensitively: the single-fact form of [`filter_for_resume`]'s match.
pub fn names_company(text: &str, company: &str) -> bool {
    company.chars().count() >= MIN_COMPANY_CHARS
        && contains_word(&text.to_lowercase(), &company.to_lowercase())
}

/// A bullet marker followed by whitespace (the résumé parser's rule), so `**Bold**`
/// and `*italic*` header lines are not bullets.
fn is_bullet(line: &str) -> bool {
    let mut chars = line.trim_start().chars();
    chars.next().is_some_and(|c| BULLET_MARKERS.contains(&c))
        && chars.next().is_some_and(char::is_whitespace)
}

/// Line range of the source's first Experience section, heading excluded (the
/// résumé parser's headings, classified as everywhere else).
fn experience_range(source: &str) -> Option<Range<usize>> {
    let parsed = parse_resume(source);
    let is_heading =
        |l: &crate::export::types::ParsedLine| matches!(l.kind, LineKind::SectionHeader);
    let start = parsed
        .lines
        .iter()
        .position(|l| is_heading(l) && classify_section(&l.text) == SectionKind::Experience)?;
    let end = parsed.lines[start + 1..]
        .iter()
        .position(is_heading)
        .map_or(parsed.lines.len(), |n| start + 1 + n);
    Some(start + 1..end)
}

/// The source's Experience section text (empty when it has none): where a role's facts are chosen from.
pub fn experience_text(source: &str) -> String {
    let lines: Vec<&str> = source.lines().collect();
    experience_range(source)
        .map(|r| lines[r].join("\n"))
        .unwrap_or_default()
}

/// Index of the line just past the role block that starts at `header`: one
/// optional date line, then bullets (and wrapped bullet text) up to a blank
/// line or the next short non-bullet line.
fn block_end(lines: &[&str], header: usize) -> usize {
    let mut i = header + 1;
    let is_text = |l: &str| !l.trim().is_empty() && !is_bullet(l);
    if i < lines.len() && is_text(lines[i]) {
        i += 1;
    }
    let mut seen_bullet = false;
    while i < lines.len() && !lines[i].trim().is_empty() {
        let line = lines[i];
        if is_bullet(line) {
            seen_bullet = true;
        } else if !(seen_bullet && line.chars().count() > HEADER_MAX_CHARS) {
            break;
        }
        i += 1;
    }
    i
}

/// `source` with each `(company, title, text)` fact added as a `- text` bullet at
/// the end of the role block of the first short non-bullet Experience line naming
/// the company (case-insensitive, whole word) and, when the title is non-empty,
/// the title too on that line or the one directly above or below it. Unchanged when no fact finds its role.
pub fn ground_source(source: &str, facts: &[(&str, &str, &str)]) -> String {
    let lines: Vec<&str> = source.lines().collect();
    let Some(range) = experience_range(source) else {
        return source.to_string();
    };
    // `**` emphasis is stripped so a bold header reads like a plain one.
    let lowered: Vec<String> = lines
        .iter()
        .map(|l| l.to_lowercase().replace("**", ""))
        .collect();
    let mut inserts: BTreeMap<usize, Vec<String>> = BTreeMap::new();
    for (company, title, text) in facts {
        let (company, title) = (company.trim().to_lowercase(), title.trim().to_lowercase());
        if company.chars().count() < MIN_COMPANY_CHARS || text.trim().is_empty() {
            continue;
        }
        // The title sits on the company line or the header-ish line right above or below it.
        let names_title = |i: usize| {
            let near = |j: usize| {
                range.contains(&j)
                    && !lines[j].trim().is_empty()
                    && !is_bullet(lines[j])
                    && lines[j].chars().count() <= HEADER_MAX_CHARS
                    && contains_word(&lowered[j], &title)
            };
            title.is_empty()
                || contains_word(&lowered[i], &title)
                || near(i + 1)
                || i.checked_sub(1).is_some_and(near)
        };
        let header = range.clone().find(|&i| {
            !is_bullet(lines[i])
                && lines[i].chars().count() <= HEADER_MAX_CHARS
                && contains_word(&lowered[i], &company)
                && names_title(i)
        });
        if let Some(h) = header {
            inserts
                .entry(block_end(&lines, h))
                .or_default()
                .push(format!("- {}", text.trim()));
        }
    }
    if inserts.is_empty() {
        return source.to_string();
    }
    let mut out: Vec<String> = Vec::with_capacity(lines.len() + inserts.len());
    for (i, line) in lines.iter().enumerate() {
        out.extend(inserts.remove(&i).unwrap_or_default());
        out.push((*line).to_string());
    }
    out.extend(inserts.into_values().flatten());
    out.join("\n")
}
