//! Bounded HTML handling for untrusted pages: a markup-size cap before parsing
//! and a single-pass visible-text walk that skips hidden content.

use scraper::{ElementRef, Html, Node};

/// More `<` than this and the rest of the page is ignored: parsing cost grows
/// with tag count, and a hostile 1 MB page can otherwise pin a worker for minutes.
const MAX_TAGS: usize = 20_000;
/// html5ever is quadratic in element nesting (20k nested divs took 13 s), so the
/// page is cut where nesting passes this. Real pages stay far below it.
const MAX_DEPTH: usize = 1_000;
/// Elements that never add nesting depth: void ones, and those whose end tag is
/// optional (sloppy `<p>`/`<li>` runs are implicitly closed by the parser).
const FLAT: &[&str] = &[
    "area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source",
    "track", "wbr", "p", "li", "dt", "dd", "tr", "td", "th", "thead", "tbody", "tfoot", "option",
    "optgroup", "colgroup", "caption",
];

/// Index just past the `</name` that ends a raw-text element opened at `from`.
fn skip_raw_text(html: &str, from: usize, name: &str) -> usize {
    let close = format!("</{name}");
    html.as_bytes()[from..]
        .windows(close.len())
        .position(|w| w.eq_ignore_ascii_case(close.as_bytes()))
        .map_or(html.len(), |i| from + i + close.len())
}

/// `html` cut before the `MAX_TAGS`-th tag, or before nesting exceeds
/// `MAX_DEPTH` (always a char boundary: it cuts at a `<`).
pub(crate) fn cap_markup(html: &str) -> &str {
    let b = html.as_bytes();
    let (mut pos, mut tags, mut depth) = (0, 0usize, 0usize);
    while let Some(off) = html[pos..].find('<') {
        let i = pos + off;
        pos = i + 1;
        tags += 1;
        if tags > MAX_TAGS {
            return &html[..i];
        }
        match b.get(i + 1) {
            Some(b'/') => depth = depth.saturating_sub(1),
            Some(c) if c.is_ascii_alphabetic() => {
                let end = b[i + 1..]
                    .iter()
                    .position(|c| !c.is_ascii_alphanumeric())
                    .map_or(b.len(), |n| i + 1 + n);
                let name = html[i + 1..end].to_ascii_lowercase();
                if matches!(name.as_str(), "script" | "style") {
                    pos = skip_raw_text(html, end, &name);
                } else if !FLAT.contains(&name.as_str()) {
                    depth += 1;
                    if depth > MAX_DEPTH {
                        return &html[..i];
                    }
                }
            }
            _ => {}
        }
    }
    html
}

/// Parse a page after capping its markup.
pub(crate) fn parse(html: &str) -> Html {
    Html::parse_document(cap_markup(html))
}

fn is_hidden(e: &ElementRef) -> bool {
    let v = e.value();
    if matches!(v.name(), "script" | "style" | "noscript" | "template")
        || v.attr("hidden").is_some()
    {
        return true;
    }
    if v.attr("aria-hidden")
        .is_some_and(|a| a.trim().eq_ignore_ascii_case("true"))
    {
        return true;
    }
    v.attr("style").is_some_and(|s| {
        let s: String = s
            .chars()
            .filter(|c| !c.is_whitespace())
            .collect::<String>()
            .to_ascii_lowercase();
        s.contains("display:none") || s.contains("visibility:hidden")
    })
}

/// Control, zero-width and bidi-override characters: invisible to a reader but
/// usable to smuggle or reorder text for a later AI prompt.
fn is_invisible(c: char) -> bool {
    (c.is_control() && !c.is_whitespace())
        || matches!(c, '\u{202A}'..='\u{202E}' | '\u{2066}'..='\u{2069}' | '\u{200B}'..='\u{200F}')
}

/// Visible text in document order, whitespace-collapsed, hidden subtrees
/// skipped. One iterative DFS (no per-node ancestor walk, no recursion).
pub(crate) fn visible_text(doc: &Html) -> String {
    let mut parts: Vec<String> = Vec::new();
    let mut stack = vec![doc.tree.root()];
    while let Some(node) = stack.pop() {
        match node.value() {
            Node::Text(t) => {
                let clean: String = t.chars().filter(|c| !is_invisible(*c)).collect();
                let clean = clean.split_whitespace().collect::<Vec<_>>().join(" ");
                if !clean.is_empty() {
                    parts.push(clean);
                }
            }
            Node::Element(_) => {
                if ElementRef::wrap(node).is_some_and(|e| is_hidden(&e)) {
                    continue;
                }
                stack.extend(node.children().rev());
            }
            Node::Document | Node::Fragment => stack.extend(node.children().rev()),
            _ => {}
        }
    }
    parts.join(" ")
}

#[cfg(test)]
mod tests;
