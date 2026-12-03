//! Field extraction from untrusted OSM / Photon property bags: every display
//! string is trimmed and clamped before it reaches the renderer.

use serde_json::Value;

use crate::company_contacts::{is_valid_email, MAX_FIELD_BYTES};

/// Display strings are untrusted OSM data: clamp what reaches the renderer.
const MAX_TEXT_CHARS: usize = 200;
pub(super) const MAX_PHONE_CHARS: usize = 40;

pub(super) fn tag<'a>(tags: &'a Value, key: &str) -> Option<&'a str> {
    tags.get(key)
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
}

pub(super) fn clamp(s: &str) -> String {
    s.chars().take(MAX_TEXT_CHARS).collect()
}

/// `"street number, postcode city"` from the given `[street, number, postcode, city]` keys.
pub(super) fn address(tags: &Value, keys: [&str; 4]) -> Option<String> {
    let join = |keys: [&str; 2]| {
        keys.iter()
            .filter_map(|k| tag(tags, k))
            .collect::<Vec<_>>()
            .join(" ")
    };
    let parts: Vec<String> = [join([keys[0], keys[1]]), join([keys[2], keys[3]])]
        .into_iter()
        .filter(|p| !p.is_empty())
        .collect();
    (!parts.is_empty()).then(|| clamp(&parts.join(", ")))
}

pub(super) fn website(tags: &Value) -> Option<String> {
    ["website", "contact:website"]
        .iter()
        .filter_map(|k| tag(tags, k))
        .find(|u| u.starts_with("http://") || u.starts_with("https://"))
        .map(clamp)
}

/// The first value of the first present tag, `;` lists cut to their head.
pub(super) fn first_value<'a>(tags: &'a Value, keys: [&str; 2]) -> Option<&'a str> {
    keys.iter()
        .filter_map(|k| tag(tags, k))
        .filter_map(|v| v.split(';').next().map(str::trim))
        .find(|v| !v.is_empty())
}

pub(super) fn email(tags: &Value) -> Option<String> {
    first_value(tags, ["email", "contact:email"])
        // Over the stored limit it is dropped, never cut into another address.
        .filter(|e| e.len() <= MAX_FIELD_BYTES && is_valid_email(e))
        .map(str::to_string)
}

pub(super) fn phone(tags: &Value) -> Option<String> {
    first_value(tags, ["phone", "contact:phone"])
        .filter(|p| !p.chars().any(char::is_control))
        .map(|p| p.chars().take(MAX_PHONE_CHARS).collect())
}
