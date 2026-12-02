//! Which same-site links of a page are worth visiting for contacts: ranked by
//! whole path tokens / anchor-text tokens (never substrings), deduplicated.

use std::collections::HashMap;

use reqwest::Url;
use scraper::Selector;

use super::dom;

/// Homepage + up to five more.
pub(crate) const MAX_PAGES: usize = 6;
/// Anchors looked at per page; a link farm cannot make us scan forever.
const MAX_ANCHORS: usize = 2_000;
/// Anchor text longer than this is not a link label.
const MAX_LABEL_CHARS: usize = 200;

/// Keyword groups, best (lowest rank) first. Each keyword is a token sequence
/// (separators `-`, `_`, `/`, `.`, spaces all normalise to one space) matched
/// against whole tokens of the percent-decoded path and of the anchor text.
const RANKS: &[&[&str]] = &[
    &["impressum", "imprint"],
    &["contact", "kontakt"],
    &[
        "legal",
        "about",
        "ueber uns",
        "ueberuns",
        "über uns",
        "überuns",
        "team",
        "people",
    ],
    &["careers", "career", "karriere", "jobs"],
];
/// A keyword inside a blog/news path is only a weak signal (`/blog/jobs-report`).
const WEAK_PATH_TOKENS: &[&str] = &["blog", "news", "presse", "press", "magazin", "article"];

const NON_HTML_EXT: &[&str] = &[
    "pdf", "jpg", "jpeg", "png", "gif", "svg", "webp", "zip", "doc", "docx", "xls", "xlsx", "mp4",
    "mp3", "css", "js", "xml", "ico",
];

/// Host without a leading `www.`, lowercased: the "same site" key.
pub(crate) fn host_key(u: &Url) -> String {
    let h = u.host_str().unwrap_or_default().to_ascii_lowercase();
    h.strip_prefix("www.").unwrap_or(&h).to_string()
}

pub(crate) fn same_site(a: &Url, b: &Url) -> bool {
    host_key(a) == host_key(b)
}

/// Lowercase, percent-decode and turn every non-alphanumeric run into one
/// space, padded: `/Ueber_Uns/` becomes ` ueber uns `.
fn tokens(s: &str) -> String {
    let decoded = urlencoding::decode(s).map_or_else(|_| s.to_string(), |d| d.into_owned());
    let mut out = String::from(" ");
    for c in decoded.to_lowercase().chars() {
        if c.is_alphanumeric() {
            out.push(c);
        } else if !out.ends_with(' ') {
            out.push(' ');
        }
    }
    if !out.ends_with(' ') {
        out.push(' ');
    }
    out
}

fn link_rank(path: &str, text: &str) -> Option<usize> {
    let (path, text) = (tokens(path), tokens(text));
    let has = |hay: &str, kw: &str| hay.contains(&format!(" {kw} "));
    let rank = RANKS
        .iter()
        .position(|kws| kws.iter().any(|k| has(&path, k) || has(&text, k)))?;
    let weak = WEAK_PATH_TOKENS.iter().any(|t| has(&path, t));
    Some(if weak { RANKS.len() } else { rank })
}

/// Dedupe key: path without a trailing slash plus the query (WordPress sites
/// link `/?page_id=2`).
fn page_key(u: &Url) -> String {
    format!(
        "{}?{}",
        u.path().trim_end_matches('/'),
        u.query().unwrap_or_default()
    )
}

/// Same-site links on `base`'s page worth visiting, best first, at most
/// `MAX_PAGES - 1`, deduplicated, never `base` itself. Honours `<base href>`.
pub(crate) fn pick_links(base: &Url, html: &str) -> Vec<Url> {
    let doc = dom::parse(html);
    let sel = Selector::parse("a[href]").expect("static selector");
    let base_sel = Selector::parse("base[href]").expect("static selector");
    let join_base = doc
        .select(&base_sel)
        .next()
        .and_then(|b| base.join(b.value().attr("href")?.trim()).ok())
        .unwrap_or_else(|| base.clone());
    let base_key = page_key(base);
    // page key -> index in `ranked`; the best (lowest) rank per page wins.
    let mut at: HashMap<String, usize> = HashMap::new();
    let mut ranked: Vec<(usize, usize, Url)> = Vec::new();
    for (idx, a) in doc.select(&sel).take(MAX_ANCHORS).enumerate() {
        let Some(href) = a.value().attr("href").map(str::trim) else {
            continue;
        };
        let Ok(mut url) = join_base.join(href) else {
            continue;
        };
        url.set_fragment(None);
        let ext = url
            .path()
            .rsplit_once('.')
            .map(|(_, e)| e.to_ascii_lowercase());
        if !matches!(url.scheme(), "http" | "https")
            || !same_site(&url, base)
            || ext.is_some_and(|e| NON_HTML_EXT.contains(&e.as_str()))
        {
            continue;
        }
        let text: String = a
            .text()
            .flat_map(str::chars)
            .take(MAX_LABEL_CHARS)
            .collect();
        let Some(rank) = link_rank(url.path(), &text) else {
            continue;
        };
        let key = page_key(&url);
        if key == base_key {
            continue;
        }
        match at.get(&key) {
            Some(&i) if rank < ranked[i].0 => ranked[i] = (rank, idx, url),
            Some(_) => {}
            None => {
                at.insert(key, ranked.len());
                ranked.push((rank, idx, url));
            }
        }
    }
    ranked.sort_by_key(|(rank, idx, _)| (*rank, *idx));
    ranked
        .into_iter()
        .take(MAX_PAGES - 1)
        .map(|(_, _, u)| u)
        .collect()
}

#[cfg(test)]
mod tests;
