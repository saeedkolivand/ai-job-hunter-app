//! Rendering primitives shared by the deterministic Projects normalization
//! (`pipeline::resume::projects`) and the section-splice utilities
//! (`stages::sections`).

use crate::pipeline::resume::project_seed::ProjectOut;
use crate::validate::content::lexicon::{
    PROJECT_DESCRIPTION_MAX_CJK_CHARS, PROJECT_DESCRIPTION_MAX_WORDS,
};

/// The `·` the locked project signature separates with. A constant because it
/// is the format, not a preference.
const PROJECT_SEPARATOR: &str = " · ";

/// ONE project, at whichever tier of the ladder its SEEDED data supports.
///
/// `pub(crate)`: [`crate::pipeline::resume::projects::normalize_projects`]
/// renders the quality-depth Projects section through this SAME ladder, so
/// the two cannot silently diverge.
pub(crate) fn render_project(project: &ProjectOut) -> String {
    let name = project.name.trim();
    let links = project.links.join(PROJECT_SEPARATOR);
    // Tier 3: no stack and no description. A bullet, so the entry still OPENS
    // an entry for `project_entry_starts` (which reads a bullet or a bold run),
    // and a link line the reader can follow — the honest form for a project the
    // source says nothing else about.
    if project.stack.is_empty() && project.description.trim().is_empty() {
        return if links.is_empty() {
            format!("• {name}")
        } else {
            format!("• {name}{PROJECT_SEPARATOR}{links}")
        };
    }
    // Tiers 1 and 2 open with the bold name, which is what makes the title line
    // an entry start for both graders.
    let mut entry = if links.is_empty() {
        format!("**{name}**")
    } else {
        format!("**{name}**{PROJECT_SEPARATOR}{links}")
    };
    if !project.stack.is_empty() {
        entry.push('\n');
        entry.push_str(&project.stack.join(PROJECT_SEPARATOR));
    }
    let description = project.description.trim();
    if !description.is_empty() {
        entry.push('\n');
        entry.push_str(&one_line(description, PROJECT_DESCRIPTION_MAX_WORDS));
    }
    entry
}

/// Words that end in `.` without ending a sentence.
const ABBREVIATIONS: [&str; 16] = [
    "inc", "ltd", "co", "corp", "vs", "etc", "approx", "incl", "dr", "mr", "mrs", "ms", "st", "jr",
    "sr", "no",
];

/// Inside an unfinished `[label](url)` link: a cut or sentence end here would
/// split it. Only real link syntax counts, so a stray `1)` never does.
fn in_link(text: &str) -> bool {
    let n = |c| text.matches(c).count();
    n('[') > n(']') || text.rfind("](").is_some_and(|i| !text[i..].contains(')'))
}

fn is_abbreviation(token: &str) -> bool {
    let stem = token.trim_end_matches('.').to_lowercase();
    // `e.g`, `u.s`, `i.e`: single letters between dots. `.NET` and `Node.js` are words.
    let initials = stem.contains('.')
        && stem
            .split('.')
            .all(|part| part.chars().count() == 1 && part.chars().all(char::is_alphabetic));
    initials || ABBREVIATIONS.contains(&stem.as_str())
}

/// Whether `token` ends a sentence: a terminator, not an abbreviation, and
/// followed by a capital, a digit or nothing.
fn ends_sentence(token: &str, next: Option<&str>) -> bool {
    token.ends_with(['.', '!', '?'])
        && !is_abbreviation(token)
        && next.is_none_or(|n| n.chars().next().is_some_and(|c| !c.is_lowercase()))
}

fn is_cjk(c: char) -> bool {
    matches!(c, '\u{3040}'..='\u{30ff}' | '\u{3400}'..='\u{9fff}' | '\u{ac00}'..='\u{d7af}')
}

/// Cut `text` to `max` chars, backing up over a token a cut would split (a URL
/// or the start of a link), then end with `…`.
fn cut_chars(text: &str, max: usize) -> String {
    let end = text.char_indices().nth(max).map_or(text.len(), |(i, _)| i);
    let mut cut = &text[..end];
    let token_start = cut.rfind(char::is_whitespace).map_or(0, |i| i + 1);
    if cut[token_start..].contains("://") {
        cut = cut[..token_start].trim_end();
    }
    // A cut inside `[label](url)` drops the whole link, back to its `[`.
    if in_link(cut) {
        cut = cut[..cut.rfind('[').unwrap_or(0)].trim_end();
    }
    format!(
        "{}…",
        cut.trim_end_matches([',', ';', ':', '.', '、', '。'])
    )
}

/// A project description as ONE short sentence: the first sentence, cut to
/// `max_words` words (or, for text with CJK characters, which has no spaces to
/// count, to `PROJECT_DESCRIPTION_MAX_CJK_CHARS` characters) with a trailing
/// `…`. Words are whitespace tokens, so a URL is never split and a cut never
/// lands inside an open `[label](url)` link.
fn one_line(description: &str, max_words: usize) -> String {
    let tokens: Vec<&str> = description.split_whitespace().collect();
    let mut words: Vec<&str> = Vec::new();
    for (i, word) in tokens.iter().enumerate() {
        words.push(word);
        if ends_sentence(word, tokens.get(i + 1).copied()) && !in_link(&words.join(" ")) {
            break;
        }
    }
    let mut text = words.join(" ");
    if text.chars().any(is_cjk) {
        if let Some((i, c)) = text
            .char_indices()
            .find(|(_, c)| matches!(c, '。' | '！' | '？'))
        {
            text.truncate(i + c.len_utf8());
        }
        let long = text.chars().count() > PROJECT_DESCRIPTION_MAX_CJK_CHARS;
        return if long {
            cut_chars(&text, PROJECT_DESCRIPTION_MAX_CJK_CHARS)
        } else {
            text
        };
    }
    if words.len() <= max_words {
        return text;
    }
    words.truncate(max_words);
    while words.len() > 1 && in_link(&words.join(" ")) {
        words.pop();
    }
    let cut = words.join(" ");
    format!("{}…", cut.trim_end_matches([',', ';', ':', '.']))
}

#[cfg(test)]
mod tests;
