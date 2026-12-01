//! Deterministic contact extraction from fetched company pages: `mailto:`
//! links, visible-text emails (incl. `[at]`/`(at)`/`name @ domain` obfuscation)
//! and schema.org JSON-LD `Person` / `email` blocks. No guessing: only
//! addresses that literally appear on the page are returned.

use std::sync::LazyLock;

use regex::Regex;
use scraper::{Html, Selector};
use serde::Serialize;
use serde_json::Value;

/// Generic mailbox local-parts, classified as [`ContactKind::Inbox`].
const GENERIC_INBOXES: &[&str] = &[
    "info",
    "kontakt",
    "contact",
    "jobs",
    "careers",
    "karriere",
    "hr",
    "bewerbung",
    "recruiting",
    "hello",
    "office",
];

/// Per-page visible-text budget handed to the (later) AI stage.
const PAGE_TEXT_CAP: usize = 8 * 1024;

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
}

/// Visible text of one fetched page. Backend-only: never sent over IPC.
/// Read by the AI extraction stage (added in a later step).
#[allow(dead_code)]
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

/// Whether two hosts belong to the same company: equal, or one a subdomain of
/// the other (`zv.fraunhofer.de` vs `fraunhofer.de`, `shop.x.com` vs `x.com`).
pub(crate) fn related_domain(a: &str, b: &str) -> bool {
    let (a, b) = (a.to_ascii_lowercase(), b.to_ascii_lowercase());
    let sub = |long: &str, short: &str| short.contains('.') && long.ends_with(&format!(".{short}"));
    a == b || sub(&a, &b) || sub(&b, &a)
}

fn is_generic(local: &str) -> bool {
    GENERIC_INBOXES.contains(&local)
}

/// Normalise + validate an address; `None` for image-like or off-domain ones.
fn clean_email(raw: &str, site_domain: &str) -> Option<String> {
    let raw = raw
        .trim()
        .trim_start_matches("mailto:")
        .to_ascii_lowercase();
    let caps = EMAIL_RE.captures(&raw)?;
    let (local, domain) = (&caps[1], &caps[2]);
    let tld = domain.rsplit('.').next().unwrap_or_default();
    if local.len() > 64 || NOT_TLDS.contains(&tld) || !related_domain(domain, site_domain) {
        return None;
    }
    Some(format!("{local}@{domain}"))
}

fn email_contact(email: String, role: Option<String>, url: &str) -> LookupContact {
    let local = email.split('@').next().unwrap_or_default();
    LookupContact {
        kind: if is_generic(local) {
            ContactKind::Inbox
        } else {
            ContactKind::Person
        },
        name: None,
        role,
        email: Some(email),
        source: ContactSource::Website,
        source_url: url.to_string(),
        confidence: None,
    }
}

/// Visible text: text nodes outside `script`/`style`/`noscript`, whitespace-collapsed.
fn visible_text(doc: &Html) -> String {
    let mut parts: Vec<&str> = Vec::new();
    for node in doc.tree.nodes() {
        let Some(t) = node.value().as_text() else {
            continue;
        };
        let hidden = node.ancestors().any(|a| {
            a.value()
                .as_element()
                .is_some_and(|e| matches!(e.name(), "script" | "style" | "noscript"))
        });
        if !hidden {
            parts.push(t.trim());
        }
    }
    parts.retain(|p| !p.is_empty());
    parts.join(" ")
}

fn truncate_chars(s: &str, max_bytes: usize) -> String {
    let mut end = s.len().min(max_bytes);
    while !s.is_char_boundary(end) {
        end -= 1;
    }
    s[..end].to_string()
}

fn mailto_emails(doc: &Html) -> Vec<String> {
    let sel = Selector::parse("a[href]").expect("static selector");
    doc.select(&sel)
        .filter_map(|a| a.value().attr("href"))
        .filter(|h| h.len() >= 7 && h[..7].eq_ignore_ascii_case("mailto:"))
        .flat_map(|h| {
            let addrs = h[7..]
                .split('?')
                .next()
                .unwrap_or_default()
                .replace("%40", "@");
            addrs.split(',').map(str::to_string).collect::<Vec<_>>()
        })
        .collect()
}

fn json_ld_contacts(doc: &Html, site_domain: &str, url: &str) -> Vec<LookupContact> {
    let sel = Selector::parse(r#"script[type="application/ld+json"]"#).expect("static selector");
    let mut out = Vec::new();
    for script in doc.select(&sel) {
        let body: String = script.text().collect();
        if let Ok(v) = serde_json::from_str::<Value>(body.trim()) {
            walk_ld(&v, None, site_domain, url, &mut out);
        }
    }
    out
}

fn str_field(o: &serde_json::Map<String, Value>, key: &str) -> Option<String> {
    o.get(key)?
        .as_str()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
}

fn is_type(o: &serde_json::Map<String, Value>, ty: &str) -> bool {
    match o.get("@type") {
        Some(Value::String(s)) => s == ty,
        Some(Value::Array(a)) => a.iter().any(|x| x.as_str() == Some(ty)),
        _ => false,
    }
}

/// Recursive JSON-LD walk. `hint` is the parent property (`founder` gives a
/// role when the `Person` has no `jobTitle`).
fn walk_ld(v: &Value, hint: Option<&str>, domain: &str, url: &str, out: &mut Vec<LookupContact>) {
    match v {
        Value::Array(items) => items
            .iter()
            .for_each(|i| walk_ld(i, hint, domain, url, out)),
        Value::Object(o) => {
            let email = str_field(o, "email").and_then(|e| clean_email(&e, domain));
            if is_type(o, "Person") {
                let role = str_field(o, "jobTitle")
                    .or_else(|| (hint == Some("founder")).then(|| "Founder".to_string()));
                if let Some(name) = str_field(o, "name") {
                    let kind = ContactKind::Person;
                    let source = ContactSource::Website;
                    let source_url = url.to_string();
                    out.push(LookupContact {
                        kind,
                        name: Some(name),
                        role,
                        email,
                        source,
                        source_url,
                        confidence: None,
                    });
                }
            } else if let Some(email) = email {
                out.push(email_contact(email, str_field(o, "contactType"), url));
            }
            for (k, child) in o {
                if child.is_object() || child.is_array() {
                    walk_ld(child, Some(k), domain, url, out);
                }
            }
        }
        _ => {}
    }
}

/// Extract contacts + visible text from one page. `site_domain` is the
/// company's host (an address must be on it or a sub/parent domain to count).
pub(crate) fn extract_page(page_url: &str, html: &str, site_domain: &str) -> Extracted {
    let doc = Html::parse_document(html);
    let text = visible_text(&doc);

    let mut contacts = json_ld_contacts(&doc, site_domain, page_url);

    let deobfuscated = DOT_RE
        .replace_all(&AT_RE.replace_all(&text, "@"), ".")
        .into_owned();
    let candidates = mailto_emails(&doc).into_iter().chain(
        EMAIL_RE
            .find_iter(&deobfuscated)
            .map(|m| m.as_str().to_string()),
    );
    for raw in candidates {
        if let Some(email) = clean_email(&raw, site_domain) {
            if !contacts
                .iter()
                .any(|c| c.email.as_deref() == Some(email.as_str()))
            {
                contacts.push(email_contact(email, None, page_url));
            }
        }
    }
    Extracted {
        contacts,
        text: truncate_chars(&text, PAGE_TEXT_CAP),
    }
}

#[cfg(test)]
mod tests;
