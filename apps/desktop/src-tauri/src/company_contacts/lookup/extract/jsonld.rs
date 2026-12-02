//! schema.org JSON-LD: `Person` entries are accepted only at the top level or
//! as a `founder` / `employee` / `member` / `contactPoint` of the described
//! organisation. A `Person` under `review.author`, `Article.author` and the
//! like is a third party, not a company contact.

use scraper::{Html, Selector};
use serde_json::{Map, Value};

use super::{clean_email, email_contact, ContactKind, ContactSource, LookupContact};

const PERSON_PARENTS: &[&str] = &["founder", "employee", "member", "contactPoint"];

pub(super) fn contacts(doc: &Html, site_domain: &str, url: &str) -> Vec<LookupContact> {
    let sel = Selector::parse(r#"script[type="application/ld+json"]"#).expect("static selector");
    let mut out = Vec::new();
    for script in doc.select(&sel) {
        let body: String = script.text().collect();
        if let Ok(v) = serde_json::from_str::<Value>(body.trim()) {
            walk(&v, None, site_domain, url, &mut out);
        }
    }
    out
}

fn str_field(o: &Map<String, Value>, key: &str) -> Option<String> {
    o.get(key)?
        .as_str()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
}

/// `@type` match on the last path segment, so `https://schema.org/Person` counts
/// as `Person`; arrays of types are searched.
fn is_type(o: &Map<String, Value>, ty: &str) -> bool {
    let last = |s: &str| s.rsplit(['/', '#']).next().is_some_and(|l| l == ty);
    match o.get("@type") {
        Some(Value::String(s)) => last(s),
        Some(Value::Array(a)) => a.iter().filter_map(Value::as_str).any(last),
        _ => false,
    }
}

/// Recursive walk. `hint` is the parent property (`None` at the top level, and
/// through `@graph`); a `founder` parent gives a role when `jobTitle` is absent.
fn walk(v: &Value, hint: Option<&str>, domain: &str, url: &str, out: &mut Vec<LookupContact>) {
    match v {
        Value::Array(items) => items.iter().for_each(|i| walk(i, hint, domain, url, out)),
        Value::Object(o) => {
            let email = str_field(o, "email").and_then(|e| clean_email(&e, domain));
            if is_type(o, "Person") {
                if hint.is_none_or(|h| PERSON_PARENTS.contains(&h)) {
                    push_person(o, hint, email, url, out);
                }
            } else if let Some(email) = email {
                out.push(email_contact(email, str_field(o, "contactType"), url));
            }
            for (k, child) in o {
                if child.is_object() || child.is_array() {
                    let child_hint = if k == "@graph" {
                        hint
                    } else {
                        Some(k.as_str())
                    };
                    walk(child, child_hint, domain, url, out);
                }
            }
        }
        _ => {}
    }
}

fn push_person(
    o: &Map<String, Value>,
    hint: Option<&str>,
    email: Option<String>,
    url: &str,
    out: &mut Vec<LookupContact>,
) {
    let Some(name) = str_field(o, "name") else {
        return;
    };
    let role = str_field(o, "jobTitle")
        .or_else(|| (hint == Some("founder")).then(|| "Founder".to_string()));
    out.push(LookupContact {
        kind: ContactKind::Person,
        name: Some(name),
        role,
        email,
        source: ContactSource::Website,
        source_url: url.to_string(),
        confidence: None,
        verification: None,
    });
}
