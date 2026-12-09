//! Deterministic language-requirement detector. Precision over recall: any
//! doubt (negation, "or" between languages, a place/market word, a working-
//! language statement) emits nothing, so the job stays visible.
//!
//! A cue binds to its own clause only; a clause of bare language names inherits
//! the cue of the previous clause that named a language ("Fluent in German,
//! English and French"), never one that did not.

use super::lexicon as lex;
use super::{LanguageRequirement, Requirement};

/// Longest text scanned; a posting past this is boilerplate.
const MAX_CHARS: usize = 30_000;

pub fn detect(title: &str, text: &str) -> Vec<LanguageRequirement> {
    let mut found: Vec<LanguageRequirement> = Vec::new();
    let capped: String = text.chars().take(MAX_CHARS).collect();
    for sentence in std::iter::once(title).chain(sentences(&capped)) {
        for req in sentence_requirements(&tokenize(sentence)) {
            merge(&mut found, req);
        }
    }
    found
}

fn merge(found: &mut Vec<LanguageRequirement>, req: LanguageRequirement) {
    let Some(existing) = found.iter_mut().find(|r| r.language == req.language) else {
        found.push(req);
        return;
    };
    // Required beats nice-to-have, and takes its level with it.
    if existing.requirement == Requirement::NiceToHave && req.requirement == Requirement::Required {
        existing.requirement = Requirement::Required;
        if req.level.is_some() {
            existing.level = req.level;
        }
    } else if existing.level.is_none() && existing.requirement == req.requirement {
        existing.level = req.level;
    }
}

/// Lines, bullets and sentences (a `.`/`!`/`?` followed by whitespace or the end).
fn sentences(text: &str) -> impl Iterator<Item = &str> {
    let chars: Vec<(usize, char)> = text.char_indices().collect();
    let mut cuts = vec![0usize];
    for (n, &(i, c)) in chars.iter().enumerate() {
        let next_blank = chars.get(n + 1).is_none_or(|&(_, d)| d.is_whitespace());
        let end = c == '\n'
            || matches!(c, '•' | '·' | '▪' | '●' | '■')
            || (matches!(c, '.' | '!' | '?') && next_blank);
        if end {
            cuts.push(i + c.len_utf8());
        }
    }
    cuts.push(text.len());
    let owned: Vec<&str> = cuts.windows(2).map(|w| &text[w[0]..w[1]]).collect();
    owned.into_iter().filter(|s| !s.trim().is_empty())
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
        } else if c == '\'' || c == '’' {
            // "isn't" -> "isnt"
        } else {
            flush(&mut word, &mut out);
            if matches!(c, ',' | ';' | '/' | '(' | ')') {
                out.push(c.to_string());
            }
        }
    }
    flush(&mut word, &mut out);
    out
}

#[derive(Clone, Copy, PartialEq)]
enum Cue {
    Required,
    Nice,
}

struct Clause {
    mentions: Vec<(usize, &'static str)>,
    cue: Option<(Cue, Option<String>)>,
    only_names: bool,
}

fn sentence_requirements(tokens: &[String]) -> Vec<LanguageRequirement> {
    let ignored = tokens.iter().enumerate().any(|(i, t)| {
        lex::is_negation(t)
            || lex::is_working_language_cue(i.checked_sub(1).map_or("", |p| &tokens[p]), t)
    });
    if ignored {
        return Vec::new();
    }
    let mut out = Vec::new();
    let mut previous: Option<(Cue, Option<String>)> = None;
    for clause in clauses(tokens)
        .iter()
        .map(|range| analyze(tokens, range.0, range.1))
    {
        if clause.mentions.is_empty() {
            continue;
        }
        let cue = match (&clause.cue, clause.only_names) {
            (Some(c), _) => Some(c.clone()),
            (None, true) => previous.clone(),
            (None, false) => None,
        };
        previous = cue.clone();
        let Some((cue, level)) = cue else { continue };
        let requirement = if cue == Cue::Nice {
            Requirement::NiceToHave
        } else {
            Requirement::Required
        };
        for (_, language) in &clause.mentions {
            out.push(LanguageRequirement {
                language: (*language).to_string(),
                level: level.clone(),
                requirement,
            });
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
        let split = matches!(t.as_str(), "," | ";") || contrast;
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
        } else if split {
            out.push((start, i));
            start = i + 1;
        }
    }
    out.push((start, tokens.len()));
    out.into_iter().filter(|(a, b)| a < b).collect()
}

fn mention_at(tokens: &[String], i: usize) -> Option<&'static str> {
    let t = tokens[i].as_str();
    if let Some(code) = lex::bare_language(t) {
        let next = tokens.get(i + 1).map(String::as_str).unwrap_or("");
        return (!lex::is_non_skill_noun(next)).then_some(code);
    }
    let code = lex::adjectival_language(t)?;
    // "der deutschen und englischen Sprache": look past the list to the noun.
    let noun = tokens[i + 1..]
        .iter()
        .find(|n| !lex::is_conjunction(n) && lex::adjectival_language(n).is_none())?;
    lex::is_language_noun(noun).then_some(code)
}

fn analyze(tokens: &[String], a: usize, b: usize) -> Clause {
    let mentions: Vec<(usize, &'static str)> = (a..b)
        .filter_map(|i| mention_at(tokens, i).map(|c| (i, c)))
        .collect();
    let words = &tokens[a..b];
    let only_names = words.iter().enumerate().all(|(k, t)| {
        mention_at(tokens, a + k).is_some() || lex::is_conjunction(t) || lex::is_language_noun(t)
    });
    // "German or English", "Deutsch/Englisch": an alternative, so neither is certain.
    let ambiguous: Vec<usize> = mentions
        .windows(2)
        .filter(|w| tokens[w[0].0 + 1..w[1].0].iter().any(|t| lex::is_or(t)))
        .flat_map(|w| [w[0].0, w[1].0])
        .collect();
    let mentions: Vec<_> = mentions
        .into_iter()
        .filter(|(i, _)| !ambiguous.contains(i))
        .collect();
    Clause {
        cue: cue_of(words),
        mentions,
        only_names,
    }
}

fn cue_of(words: &[String]) -> Option<(Cue, Option<String>)> {
    let any = |f: fn(&str) -> bool| words.iter().any(|t| f(t));
    let level = level_of(words);
    if any(lex::is_nice) {
        return Some((Cue::Nice, level));
    }
    let quality = any(lex::is_quality) && any(lex::is_skill_noun);
    (any(lex::is_required_cue) || quality || level.is_some()).then_some((Cue::Required, level))
}

fn level_of(words: &[String]) -> Option<String> {
    if let Some(l) = words.iter().find_map(|t| lex::cefr(t)) {
        return Some(l.to_string());
    }
    let has = |f: fn(&str) -> bool| words.iter().any(|t| f(t));
    if has(lex::is_native) {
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
