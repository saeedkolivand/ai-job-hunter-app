//! Deterministic language-requirement detector. Precision over recall: any
//! doubt emits nothing, so the job stays visible.
//!
//! * A bare language name counts as a skill only when what follows it keeps it
//!   one ([`lex::may_follow_language`]): "German team" / "German payroll" never do.
//! * A requirement cue must sit within [`WINDOW`] tokens of the name (or the
//!   `and`-joined list it belongs to); a nice-to-have cue anywhere in the clause
//!   wins, because nice never flags.
//! * A level word counts only right next to the name ("Fluent German", "German (C1)").
//! * A `Nice to have:` style heading downgrades the lines under it until the next
//!   heading. Negation, "or" between languages and working-language statements
//!   drop the whole sentence.

use std::collections::HashSet;

use super::lexicon as lex;
use super::{LanguageRequirement, Requirement};

/// Longest text scanned; a posting past this is boilerplate.
const MAX_CHARS: usize = 30_000;
/// Tokens a requirement cue may sit from the language it qualifies.
const WINDOW: usize = 4;
/// Tokens a bare level word may sit from the language it qualifies.
const LEVEL_WINDOW: usize = 2;

pub fn detect(title: &str, text: &str) -> Vec<LanguageRequirement> {
    let mut found: Vec<LanguageRequirement> = Vec::new();
    let mut nice_section = false;
    let capped: String = text.chars().take(MAX_CHARS).collect();
    found_into(&mut found, sentence_requirements(&tokenize(title), false));
    for line in capped.lines() {
        let tokens = tokenize(line);
        if let Some(nice) = heading(line, &tokens) {
            nice_section = nice;
            continue;
        }
        for sentence in sentences(line) {
            found_into(
                &mut found,
                sentence_requirements(&tokenize(sentence), nice_section),
            );
        }
    }
    found
}

fn found_into(found: &mut Vec<LanguageRequirement>, reqs: Vec<LanguageRequirement>) {
    for req in reqs {
        merge(found, req);
    }
}

fn merge(found: &mut Vec<LanguageRequirement>, req: LanguageRequirement) {
    let Some(existing) = found.iter_mut().find(|r| r.language == req.language) else {
        found.push(req);
        return;
    };
    // Required beats nice-to-have, and takes its level with it.
    if existing.requirement == Requirement::NiceToHave && req.requirement == Requirement::Required {
        // The required mention's own level (or none): never the optional one's.
        existing.requirement = Requirement::Required;
        existing.level = req.level;
    } else if existing.level.is_none() && existing.requirement == req.requirement {
        existing.level = req.level;
    }
}

/// `Some(true)` for a nice-to-have heading, `Some(false)` for any other heading
/// (a line ending in `:` or a markdown `#`), `None` for ordinary text. A heading
/// never names a language and is never a bullet.
fn heading(line: &str, tokens: &[String]) -> Option<bool> {
    let trimmed = line.trim();
    let bullet = trimmed.starts_with(['•', '·', '▪', '●', '■', '-', '*', '–']);
    let named = (0..tokens.len()).any(|i| mention_at(tokens, i).is_some());
    if tokens.is_empty() || bullet || named {
        return None;
    }
    let short = tokens.len() <= 5 && !trimmed.ends_with(['.', '!', '?']);
    let nice = short && lex::is_optional_heading(tokens);
    let section = short && tokens.iter().any(|t| lex::is_requirements_heading_word(t));
    (nice || section || trimmed.ends_with(':') || trimmed.starts_with('#')).then_some(nice)
}

/// Sentences of one line: a `.`/`!`/`?` followed by whitespace or the end, or a bullet glyph.
fn sentences(line: &str) -> Vec<&str> {
    let chars: Vec<(usize, char)> = line.char_indices().collect();
    let mut cuts = vec![0usize];
    for (n, &(i, c)) in chars.iter().enumerate() {
        let next_blank = chars.get(n + 1).is_none_or(|&(_, d)| d.is_whitespace());
        if matches!(c, '•' | '·' | '▪' | '●' | '■') || (matches!(c, '.' | '!' | '?') && next_blank)
        {
            cuts.push(i + c.len_utf8());
        }
    }
    cuts.push(line.len());
    cuts.windows(2)
        .map(|w| &line[w[0]..w[1]])
        .filter(|s| !s.trim().is_empty())
        .collect()
}

fn tokenize(s: &str) -> Vec<String> {
    let mut out = Vec::new();
    let mut word = String::new();
    let flush = |word: &mut String, out: &mut Vec<String>| {
        if !word.is_empty() {
            out.push(std::mem::take(word));
        }
    };
    for c in s.chars() {
        if c.is_alphanumeric() {
            word.extend(c.to_lowercase());
        } else if c != '\'' && c != '’' {
            flush(&mut word, &mut out);
            if matches!(c, ',' | ';' | '/' | '(' | ')') {
                out.push(c.to_string());
            }
        }
    }
    flush(&mut word, &mut out);
    out
}

fn mention_at(tokens: &[String], i: usize) -> Option<&'static str> {
    let t = tokens[i].as_str();
    if let Some(code) = lex::bare_language(t) {
        let next = tokens.get(i + 1).map_or("", String::as_str);
        let compound = lex::bare_name_is_compound(t);
        return (next.is_empty() || compound || lex::may_follow_language(next)).then_some(code);
    }
    let code = lex::adjectival_language(t)?;
    // "der deutschen und englischen Sprache": look past the list to the noun.
    let noun = tokens[i + 1..]
        .iter()
        .find(|n| !lex::is_conjunction(n) && lex::adjectival_language(n).is_none())?;
    lex::is_language_noun(noun).then_some(code)
}

fn sentence_requirements(tokens: &[String], nice_section: bool) -> Vec<LanguageRequirement> {
    let ignored = tokens.iter().enumerate().any(|(i, t)| {
        lex::is_negation(t)
            || lex::is_working_language_cue(i.checked_sub(1).map_or("", |p| &tokens[p]), t)
    });
    if ignored {
        return Vec::new();
    }
    let mentions: Vec<(usize, &'static str)> = (0..tokens.len())
        .filter_map(|i| mention_at(tokens, i).map(|c| (i, c)))
        .collect();
    let ambiguous = alternatives(tokens, &mentions);
    let mut out = Vec::new();
    let mut previous: Option<(Requirement, Option<String>)> = None;
    for (a, b) in clauses(tokens) {
        let here: Vec<(usize, &str)> = mentions
            .iter()
            .filter(|(i, _)| (a..b).contains(i) && !ambiguous.contains(i))
            .copied()
            .collect();
        if here.is_empty() {
            continue;
        }
        let names_only = tokens[a..b].iter().enumerate().all(|(k, t)| {
            mention_at(tokens, a + k).is_some()
                || lex::is_conjunction(t)
                || lex::is_language_noun(t)
        });
        for (i, language) in here {
            let own = cue_for(tokens, a, b, i);
            let cue = own.or_else(|| if names_only { previous.clone() } else { None });
            previous = cue.clone();
            let cue = if nice_section {
                Some((Requirement::NiceToHave, cue.and_then(|c| c.1)))
            } else {
                cue
            };
            if let Some((requirement, level)) = cue {
                out.push(LanguageRequirement {
                    language: language.to_string(),
                    level,
                    requirement,
                });
            }
        }
    }
    out
}

/// Mentions that are one of several alternatives ("German or English",
/// "German, French or English"): nothing is certain about any of them.
fn alternatives(tokens: &[String], mentions: &[(usize, &str)]) -> HashSet<usize> {
    let mut out = HashSet::new();
    for w in mentions.windows(2) {
        if tokens[w[0].0 + 1..w[1].0].iter().any(|t| lex::is_or(t)) {
            out.extend([w[0].0, w[1].0]);
        }
    }
    // An enumeration leading into an "or": "German, French or English".
    for w in mentions.windows(2).rev() {
        let enumeration = tokens[w[0].0 + 1..w[1].0].iter().all(|t| {
            t == "," || lex::is_conjunction(t) || lex::is_level_word(t) || t == "(" || t == ")"
        });
        if enumeration && out.contains(&w[1].0) {
            out.insert(w[0].0);
        }
    }
    out
}

/// Clause ranges `[start, end)`: split on `,` `;` and contrast words, and around a
/// parenthesis that itself names a language ("Fluent English (German is a plus)").
fn clauses(tokens: &[String]) -> Vec<(usize, usize)> {
    let mut out = Vec::new();
    let mut start = 0;
    let mut paren_start: Option<usize> = None;
    for (i, t) in tokens.iter().enumerate() {
        let contrast = matches!(
            t.as_str(),
            "but" | "aber" | "while" | "whereas" | "maar" | "mais" | "während"
        );
        if t == "(" {
            paren_start = Some(i);
        } else if t == ")" {
            if let Some(p) = paren_start.take() {
                if (p..i).any(|j| mention_at(tokens, j).is_some()) {
                    out.push((start, p));
                    out.push((p + 1, i));
                    start = i + 1;
                }
            }
        } else if matches!(t.as_str(), "," | ";") || contrast {
            out.push((start, i));
            start = i + 1;
        }
    }
    out.push((start, tokens.len()));
    out.into_iter().filter(|(a, b)| a < b).collect()
}

/// The `and`-joined run of language names around `i` ("Dutch and English").
fn group_span(tokens: &[String], a: usize, b: usize, i: usize) -> (usize, usize) {
    let (mut lo, mut hi) = (i, i);
    while hi + 2 < b && lex::is_conjunction(&tokens[hi + 1]) && mention_at(tokens, hi + 2).is_some()
    {
        hi += 2;
    }
    while lo >= a + 2
        && lex::is_conjunction(&tokens[lo - 1])
        && mention_at(tokens, lo - 2).is_some()
    {
        lo -= 2;
    }
    (lo, hi)
}

fn cue_for(
    tokens: &[String],
    a: usize,
    b: usize,
    i: usize,
) -> Option<(Requirement, Option<String>)> {
    let (lo, hi) = group_span(tokens, a, b, i);
    let near = &tokens[lo.saturating_sub(WINDOW).max(a)..(hi + WINDOW + 1).min(b)];
    let adjacent = &tokens[lo.saturating_sub(LEVEL_WINDOW).max(a)..(hi + LEVEL_WINDOW + 1).min(b)];
    let level = nearest_cefr(tokens, a, b, i)
        .or_else(|| level_of(adjacent))
        .or_else(|| level_of(near));
    if tokens[a..b].iter().any(|t| lex::is_nice(t)) {
        return Some((Requirement::NiceToHave, level));
    }
    let inherent_skill = lex::bare_name_is_compound(&tokens[i]);
    let quality = tokens[a..b].iter().any(|t| lex::is_quality(t))
        && (inherent_skill || near.iter().any(|t| lex::is_skill_noun(t)));
    let required =
        near.iter().any(|t| lex::is_required_cue(t)) || quality || level_of(adjacent).is_some();
    required.then_some((Requirement::Required, level))
}

/// The CEFR token closest to mention `i` (within [`LEVEL_WINDOW`]), so each name
/// in "English C1 and German B2" keeps its own level.
fn nearest_cefr(tokens: &[String], a: usize, b: usize, i: usize) -> Option<String> {
    (i.saturating_sub(LEVEL_WINDOW).max(a)..(i + LEVEL_WINDOW + 1).min(b))
        .filter_map(|j| lex::cefr(&tokens[j]).map(|l| (j.abs_diff(i), l)))
        .min_by_key(|(d, _)| *d)
        .map(|(_, l)| l.to_string())
}

fn level_of(words: &[String]) -> Option<String> {
    if let Some(l) = words.iter().find_map(|t| lex::cefr(t)) {
        return Some(l.to_string());
    }
    let has = |f: fn(&str) -> bool| words.iter().any(|t| f(t));
    if (0..words.len()).any(|i| lex::native_at(words, i)) {
        Some("native".into())
    } else if has(lex::is_business)
        || (words.iter().any(|t| t == "business") && has(lex::is_fluent))
    {
        Some("business".into())
    } else if has(lex::is_fluent) {
        Some("fluent".into())
    } else {
        None
    }
}
