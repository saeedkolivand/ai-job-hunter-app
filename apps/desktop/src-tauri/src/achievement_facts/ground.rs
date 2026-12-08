//! Ground the factual validators on the user's facts, per role. A fact is
//! inserted as a bullet at the end of the source role block whose header names
//! its company, so it is evidence for THAT role only; a fact whose role cannot
//! be found is not grounded anywhere. The TS mirror (`groundedSource` in
//! `packages/prompts/src/generate/resume/achievement-facts.ts`) implements the
//! same rules and is pinned against the same vectors.

use std::collections::BTreeMap;

use super::{contains_word, MIN_COMPANY_CHARS};

/// A header line is short; a longer line naming the company is prose (a summary).
const HEADER_MAX_CHARS: usize = 120;
const BULLET_MARKERS: [char; 6] = ['-', '•', '*', '–', '·', '▪'];

/// True when `company` (at least [`MIN_COMPANY_CHARS`] chars) occurs in `text` as a whole
/// word, case-insensitively: the single-fact form of [`filter_for_resume`]'s match.
pub fn names_company(text: &str, company: &str) -> bool {
    company.chars().count() >= MIN_COMPANY_CHARS
        && contains_word(&text.to_lowercase(), &company.to_lowercase())
}

fn is_bullet(line: &str) -> bool {
    line.trim_start()
        .chars()
        .next()
        .is_some_and(|c| BULLET_MARKERS.contains(&c))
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

/// `source` with each `(company, text)` fact added as a `- text` bullet at the
/// end of the role block of the first short non-bullet line naming the company
/// (case-insensitive, whole word). Unchanged when no fact finds its role.
pub fn ground_source(source: &str, facts: &[(&str, &str)]) -> String {
    let lines: Vec<&str> = source.lines().collect();
    let lowered: Vec<String> = lines.iter().map(|l| l.to_lowercase()).collect();
    let mut inserts: BTreeMap<usize, Vec<String>> = BTreeMap::new();
    for (company, text) in facts {
        let company = company.trim().to_lowercase();
        if company.chars().count() < MIN_COMPANY_CHARS || text.trim().is_empty() {
            continue;
        }
        let header = (0..lines.len()).find(|&i| {
            !is_bullet(lines[i])
                && lines[i].chars().count() <= HEADER_MAX_CHARS
                && contains_word(&lowered[i], &company)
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
