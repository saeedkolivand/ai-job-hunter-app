//! Emails that are not a plain `mailto:`: Cloudflare email protection and
//! spelled-out `name at domain dot de`.

use std::sync::LazyLock;

use regex::Regex;
use scraper::{Html, Selector};

const CF_HREF: &str = "/cdn-cgi/l/email-protection#";
/// Words that precede "at" in prose ("reach us at acme dot de"), never a mailbox.
const PROSE_LOCALS: &[&str] = &["us", "me", "you", "home", "work", "here", "there", "it"];

static SPELLED_RE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"(?i)\b([a-z0-9][a-z0-9._%+-]*)\s+at\s+([a-z0-9-]+(?:\s+dot\s+[a-z0-9-]+)+)\b")
        .expect("static regex")
});

/// Decode a Cloudflare `data-cfemail` / `email-protection#` value: the first
/// hex byte is the XOR key, every following byte is one key-XORed character.
pub(super) fn decode_cfemail(hex: &str) -> Option<String> {
    let hex = hex.trim();
    if hex.len() < 4 || !hex.len().is_multiple_of(2) || !hex.bytes().all(|b| b.is_ascii_hexdigit())
    {
        return None;
    }
    let bytes: Vec<u8> = (0..hex.len())
        .step_by(2)
        .map(|i| u8::from_str_radix(&hex[i..i + 2], 16))
        .collect::<Result<_, _>>()
        .ok()?;
    let (key, data) = bytes.split_first()?;
    let decoded: Vec<u8> = data.iter().map(|b| b ^ key).collect();
    String::from_utf8(decoded).ok()
}

/// Decoded addresses of every protected link / span on the page.
pub(super) fn cloudflare_emails(doc: &Html) -> Vec<String> {
    let sel = Selector::parse(r#"a[href*="/cdn-cgi/l/email-protection#"], [data-cfemail]"#)
        .expect("static selector");
    doc.select(&sel)
        .filter_map(|e| {
            let v = e.value();
            let hex = v
                .attr("data-cfemail")
                .or_else(|| v.attr("href")?.split_once(CF_HREF).map(|(_, h)| h))?;
            decode_cfemail(hex.split(['?', '&']).next().unwrap_or_default())
        })
        .collect()
}

/// `anna at acme dot de` in visible text. The caller still validates the result
/// against the company's domain, which keeps prose false positives out.
pub(super) fn spelled_out_emails(text: &str) -> Vec<String> {
    SPELLED_RE
        .captures_iter(text)
        .filter(|c| !PROSE_LOCALS.contains(&c[1].to_ascii_lowercase().as_str()))
        .map(|c| {
            let domain: Vec<&str> = c[2]
                .split_whitespace()
                .filter(|w| !w.eq_ignore_ascii_case("dot"))
                .collect();
            format!("{}@{}", &c[1], domain.join("."))
        })
        .collect()
}
