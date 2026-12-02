//! Deterministic contact extraction from fetched company pages: `mailto:`
//! links, Cloudflare-protected addresses, visible-text emails (incl.
//! `[at]`/`(at)`/`name at domain dot de` obfuscation) and schema.org JSON-LD
//! `Person` / `email` blocks. No guessing: only addresses that literally appear
//! on the page are returned, and only on the company's registrable domain.

mod jsonld;
mod obfuscation;

use std::collections::HashSet;
use std::sync::LazyLock;

use regex::Regex;
use scraper::Selector;
use serde::Serialize;

use super::dom;
use super::domain::related_domain;

/// Generic mailbox local-parts: they stay an [`ContactKind::Inbox`] even when a
/// named source attaches a person's name to them.
const GENERIC_INBOXES: &[&str] = &[
    "info",
    "kontakt",
    "contact",
    "jobs",
    "job",
    "careers",
    "career",
    "karriere",
    "hr",
    "bewerbung",
    "bewerbungen",
    "recruiting",
    "recruitment",
    "hello",
    "hallo",
    "office",
    "support",
    "sales",
    "presse",
    "press",
    "datenschutz",
    "privacy",
    "service",
    "mail",
    "team",
    "webmaster",
    "personal",
    "verwaltung",
];

/// Per-page visible-text budget handed to the (later) AI stage.
const PAGE_TEXT_CAP: usize = 8 * 1024;
/// A page that "has" more contacts than this is a list/spam page.
const MAX_CONTACTS_PER_PAGE: usize = 50;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum ContactKind {
    Person,
    Inbox,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum ContactSource {
    Website,
    Hunter,
    /// A public company register (FR, NO, UK).
    Registry,
    Wikidata,
}

/// One contact candidate, wire shape of `company_contacts_lookup`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LookupContact {
    pub kind: ContactKind,
    pub name: Option<String>,
    pub role: Option<String>,
    pub email: Option<String>,
    pub source: ContactSource,
    pub source_url: String,
    pub confidence: Option<u8>,
    /// Hunter's `verification.status` as given (`valid`, `accept_all`, `unknown`, ...).
    /// Omitted when the source does not verify (website results).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub verification: Option<String>,
}

/// Visible text of one fetched page. Backend-only: never sent over IPC.
/// Read by the AI extraction stage (`commands::company_contacts_lookup::ai_names`).
#[derive(Debug, Clone)]
pub(crate) struct PageText {
    pub url: String,
    pub text: String,
}

pub(crate) struct Extracted {
    pub contacts: Vec<LookupContact>,
    pub text: String,
}

static EMAIL_RE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"(?i)([a-z0-9._%+-]+)\s?@\s?([a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,})")
        .expect("static regex")
});
static AT_RE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"(?i)\s*[\[\(\{]\s*(?:at|ät)\s*[\]\)\}]\s*").expect("static regex")
});
static DOT_RE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"(?i)\s*[\[\(\{]\s*(?:dot|punkt)\s*[\]\)\}]\s*").expect("static regex")
});

const NOT_TLDS: &[&str] = &[
    "png", "jpg", "jpeg", "gif", "svg", "webp", "avif", "ico", "css", "js", "woff", "woff2",
];

pub(crate) fn is_generic(local: &str) -> bool {
    GENERIC_INBOXES.contains(&local)
}

/// A match is an address only when it is a whole token: the neighbouring
/// characters do not continue it (`anna@acme.de2`, `x_anna@acme.de`) and the
/// local part has no leading/trailing dot or `..`.
fn standalone(hay: &str, caps: &regex::Captures) -> Option<()> {
    let (whole, local) = (caps.get(0)?, caps.get(1)?.as_str());
    let before = hay[..whole.start()].chars().next_back();
    let mut after = hay[whole.end()..].chars();
    let continues = match after.next() {
        Some('.') => after.next().is_some_and(char::is_alphanumeric),
        Some(c) => c.is_alphanumeric() || matches!(c, '-' | '_'),
        None => false,
    };
    let glued = before.is_some_and(|c| c.is_alphanumeric() || c == '_');
    let bad_local = local.starts_with('.') || local.ends_with('.') || local.contains("..");
    (!continues && !glued && !bad_local).then_some(())
}

/// Normalise + validate an address; `None` for image-like or off-domain ones.
fn clean_email(raw: &str, site_domain: &str) -> Option<String> {
    let raw = raw
        .trim()
        .trim_start_matches("mailto:")
        .to_ascii_lowercase();
    let caps = EMAIL_RE.captures(&raw)?;
    standalone(&raw, &caps)?;
    let (local, domain) = (&caps[1], &caps[2]);
    let tld = domain.rsplit('.').next().unwrap_or_default();
    if local.len() > 64 || NOT_TLDS.contains(&tld) || !related_domain(domain, site_domain) {
        return None;
    }
    Some(format!("{local}@{domain}"))
}

/// An address with no name attached is an inbox; a named source can promote it
/// to a person later (see `merge`).
fn email_contact(email: String, role: Option<String>, url: &str) -> LookupContact {
    LookupContact {
        kind: ContactKind::Inbox,
        name: None,
        role,
        email: Some(email),
        source: ContactSource::Website,
        source_url: url.to_string(),
        confidence: None,
        verification: None,
    }
}

fn truncate_chars(s: &str, max_bytes: usize) -> String {
    let mut end = s.len().min(max_bytes);
    while !s.is_char_boundary(end) {
        end -= 1;
    }
    s[..end].to_string()
}

/// `mailto:` targets, scheme matched case-insensitively without byte slicing
/// (an href may start with a multibyte char).
fn mailto_emails(doc: &scraper::Html) -> Vec<String> {
    let sel = Selector::parse("a[href]").expect("static selector");
    doc.select(&sel)
        .filter_map(|a| a.value().attr("href"))
        .filter_map(|h| {
            let h = h.trim();
            let (scheme, rest) = (h.get(..7)?, h.get(7..)?);
            scheme.eq_ignore_ascii_case("mailto:").then_some(rest)
        })
        .flat_map(|rest| {
            let target = rest.split('?').next().unwrap_or_default();
            let target =
                urlencoding::decode(target).map_or_else(|_| target.to_string(), |d| d.into_owned());
            target.split(',').map(str::to_string).collect::<Vec<_>>()
        })
        .collect()
}

/// Extract contacts + visible text from one page. `site_domain` is the
/// company's host (an address must be on its registrable domain to count).
pub(crate) fn extract_page(page_url: &str, html: &str, site_domain: &str) -> Extracted {
    let doc = dom::parse(html);
    let text = dom::visible_text(&doc);

    let mut contacts = jsonld::contacts(&doc, site_domain, page_url);
    let mut seen: HashSet<String> = contacts.iter().filter_map(|c| c.email.clone()).collect();

    let deobfuscated = DOT_RE
        .replace_all(&AT_RE.replace_all(&text, "@"), ".")
        .into_owned();
    let candidates = mailto_emails(&doc)
        .into_iter()
        .chain(obfuscation::cloudflare_emails(&doc))
        .chain(
            EMAIL_RE
                .captures_iter(&deobfuscated)
                .filter(|c| standalone(&deobfuscated, c).is_some())
                .map(|c| c[0].to_string()),
        )
        .chain(obfuscation::spelled_out_emails(&text));
    for raw in candidates {
        if contacts.len() >= MAX_CONTACTS_PER_PAGE {
            break;
        }
        if let Some(email) = clean_email(&raw, site_domain) {
            if seen.insert(email.clone()) {
                contacts.push(email_contact(email, None, page_url));
            }
        }
    }
    contacts.truncate(MAX_CONTACTS_PER_PAGE);
    Extracted {
        contacts,
        text: truncate_chars(&text, PAGE_TEXT_CAP),
    }
}

#[cfg(test)]
mod tests;
