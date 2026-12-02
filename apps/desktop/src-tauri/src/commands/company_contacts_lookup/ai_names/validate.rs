//! Re-validation of the model's answer against the pages it was shown: nothing the
//! model says survives unless the page text backs it (see the parent module doc).

use serde::Deserialize;
use serde_json::Value;

use crate::company_contacts::lookup::{ContactKind, ContactSource, LookupContact};

const MAX_PEOPLE: usize = 15;
const FIELD_CAP: usize = 80;
/// Chars either side of a name occurrence in which the page must state the role.
const ROLE_WINDOW: usize = 150;

/// Single-token role keywords -> canonical label.
const HIRING_WORDS: &[(&str, &str)] = &[
    ("ceo", "CEO"),
    ("cto", "CTO"),
    ("hr", "HR"),
    ("founder", "Founder"),
    ("owner", "Owner"),
    ("inhaber", "Owner"),
    ("inhaberin", "Owner"),
    ("recruiter", "Recruiter"),
    ("recruiting", "Recruiter"),
    ("recruitment", "Recruiter"),
    ("talent", "Talent"),
    ("personalleiter", "HR"),
    ("personalleiterin", "HR"),
    ("personalleitung", "HR"),
    ("personalreferent", "HR"),
    ("personalreferentin", "HR"),
];
/// Multi-word / prefix role phrases -> canonical label.
const HIRING_PHRASES: &[(&str, &str)] = &[
    ("managing director", "Managing director"),
    ("chief executive", "CEO"),
    ("chief technology", "CTO"),
    ("human resources", "HR"),
    ("head of people", "Head of people"),
    ("people operations", "People operations"),
    ("people & culture", "People and culture"),
    ("people and culture", "People and culture"),
    ("hiring manager", "Hiring manager"),
    ("head of engineering", "Head of engineering"),
    ("vp engineering", "VP engineering"),
    ("geschäftsführ", "Managing director"),
    ("geschaeftsfuehr", "Managing director"),
];

#[derive(Deserialize)]
struct RawPerson {
    name: String,
    role: String,
    #[serde(default)]
    email: Option<String>,
    page: usize,
}

pub(super) fn norm(s: &str) -> String {
    s.split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .to_lowercase()
}

pub(super) fn clamp(s: &str) -> String {
    s.chars()
        .filter(|c| !c.is_control())
        .take(FIELD_CAP)
        .collect::<String>()
        .trim()
        .to_string()
}

/// Canonical label of the first hiring keyword in `role`, or `None`.
pub(super) fn canonical_role(role: &str) -> Option<&'static str> {
    let r = role.to_lowercase();
    HIRING_PHRASES
        .iter()
        .find(|(p, _)| r.contains(p))
        .map(|(_, l)| *l)
        .or_else(|| {
            r.split(|c: char| !c.is_alphanumeric())
                .find_map(|w| HIRING_WORDS.iter().find(|(k, _)| *k == w).map(|(_, l)| *l))
        })
}

/// `needle` occurs in `hay` with `ok_before`/`ok_after` true for the neighbouring
/// chars (start/end of `hay` always qualify). `ok_after` also sees the char after.
fn found_bounded(
    hay: &str,
    needle: &str,
    ok_before: impl Fn(char) -> bool,
    ok_after: impl Fn(char, Option<char>) -> bool,
) -> bool {
    if needle.is_empty() {
        return false;
    }
    hay.match_indices(needle).any(|(i, m)| {
        let before = hay[..i].chars().next_back();
        let mut rest = hay[i + m.len()..].chars();
        let (a1, a2) = (rest.next(), rest.next());
        before.is_none_or(&ok_before) && a1.is_none_or(|c| ok_after(c, a2))
    })
}

/// Word-boundary containment on already-normalised (lowercase, single-spaced) text.
fn contains_words(hay: &str, needle: &str) -> bool {
    found_bounded(
        hay,
        needle,
        |c| !c.is_alphanumeric(),
        |c, _| !c.is_alphanumeric(),
    )
}

/// A person's name: at least 2 tokens, or one token of at least 4 chars.
fn plausible_name(name: &str) -> bool {
    let tokens: Vec<&str> = name
        .split(|c: char| !c.is_alphanumeric())
        .filter(|t| !t.is_empty())
        .collect();
    name.chars().any(char::is_alphabetic)
        && !name.contains(['@', '<', '>'])
        && (tokens.len() >= 2 || tokens.first().is_some_and(|t| t.chars().count() >= 4))
}

/// Validate the model's JSON against the pages it was shown. Items that fail
/// any check are dropped; extra keys / extra items never pass through.
pub(super) fn validate(raw: &Value, pages: &[(&str, String)], domain: &str) -> Vec<LookupContact> {
    let texts: Vec<String> = pages.iter().map(|(_, t)| norm(t)).collect();
    let mut seen = std::collections::HashSet::new();
    let items = raw.get("people").and_then(Value::as_array);
    let mut out = Vec::new();
    for item in items.into_iter().flatten().take(MAX_PEOPLE) {
        let Ok(p) = serde_json::from_value::<RawPerson>(item.clone()) else {
            continue;
        };
        let (name, role) = (clamp(&p.name), clamp(&p.role));
        let Some(text) = texts.get(p.page) else {
            continue;
        };
        let (nname, nrole) = (norm(&name), norm(&role));
        let Some(label) = canonical_role(&role) else {
            continue;
        };
        // The page itself must tie this person to the role, not just mention both.
        if !plausible_name(&name)
            || !contains_words(text, &nname)
            || !role_near_name(text, &nname, &nrole, label)
            || !seen.insert(nname.clone())
        {
            continue;
        }
        // Model free text survives only when the page itself says it.
        let role = if contains_words(text, &nrole) {
            role
        } else {
            label.to_string()
        };
        let email = p
            .email
            .as_deref()
            .and_then(|e| clean_email(e, text, domain))
            .filter(|e| email_fits_person(e, &nname));
        out.push(LookupContact {
            kind: ContactKind::Person,
            name: Some(name),
            role: Some(role),
            email,
            source: ContactSource::Website,
            source_url: pages[p.page].0.to_string(),
            confidence: None,
            verification: None,
        });
    }
    out
}

/// Does the page state `nrole` (or any synonym of canonical `label`) within
/// `ROLE_WINDOW` chars of an occurrence of the person's name (all normalised)?
fn role_near_name(text: &str, nname: &str, nrole: &str, label: &str) -> bool {
    let terms = || {
        HIRING_WORDS
            .iter()
            .chain(HIRING_PHRASES)
            .filter(|(_, l)| *l == label)
            .map(|(k, _)| *k)
    };
    text.match_indices(nname).any(|(i, m)| {
        let before = text[..i].chars().next_back();
        let after = text[i + m.len()..].chars().next();
        if before.is_some_and(char::is_alphanumeric) || after.is_some_and(char::is_alphanumeric) {
            return false;
        }
        let from = text[..i]
            .char_indices()
            .rev()
            .nth(ROLE_WINDOW - 1)
            .map_or(0, |(b, _)| b);
        let to = text[i + m.len()..]
            .char_indices()
            .nth(ROLE_WINDOW)
            .map_or(text.len(), |(b, _)| i + m.len() + b);
        let win = &text[from..to];
        contains_words(win, nrole)
            || terms().any(|t| {
                if HIRING_PHRASES.iter().any(|(p, _)| *p == t) {
                    win.contains(t)
                } else {
                    contains_words(win, t)
                }
            })
    })
}

/// Lowercase ASCII-alphanumeric fold (umlauts transliterated) for local-part matching.
fn fold(s: &str) -> String {
    s.to_lowercase()
        .replace('ä', "ae")
        .replace('ö', "oe")
        .replace('ü', "ue")
        .replace('ß', "ss")
        .chars()
        .filter(char::is_ascii_alphanumeric)
        .collect()
}

/// The address's local part must look like THIS person's: a name token (3+ chars)
/// inside it, or first-initial + surname (`mmustermann`, `m.mustermann`).
fn email_fits_person(email: &str, nname: &str) -> bool {
    let local = fold(email.split('@').next().unwrap_or_default());
    let tokens: Vec<String> = nname
        .split(|c: char| !c.is_alphanumeric())
        .map(fold)
        .filter(|t| !t.is_empty())
        .collect();
    let initials = match (tokens.first(), tokens.last()) {
        (Some(f), Some(l)) if tokens.len() > 1 => Some(format!("{}{l}", &f[..1])),
        _ => None,
    };
    tokens
        .iter()
        .any(|t| t.len() >= 3 && local.contains(t.as_str()))
        || initials.is_some_and(|i| local == i)
}

/// An email survives only if it literally appears in the cited page (with token
/// boundaries) and sits on the company's registrable domain.
pub(super) fn clean_email(raw: &str, page_text: &str, domain: &str) -> Option<String> {
    let e = raw.trim().to_lowercase();
    let (local, host) = e.split_once('@')?;
    let ok = !local.is_empty()
        && local.len() <= 64
        && !e.contains(char::is_whitespace)
        && !host.contains('@')
        && crate::company_contacts::lookup::related_domain(host, domain)
        && found_bounded(
            page_text,
            &e,
            |c| !(c.is_ascii_alphanumeric() || "._%+-".contains(c)),
            // A sentence-ending dot after the address is fine; `.x` / `-x` is not.
            |c, next| match c {
                '.' => !next.is_some_and(|n| n.is_ascii_alphanumeric()),
                c => !(c.is_ascii_alphanumeric() || c == '-'),
            },
        );
    ok.then_some(e)
}
