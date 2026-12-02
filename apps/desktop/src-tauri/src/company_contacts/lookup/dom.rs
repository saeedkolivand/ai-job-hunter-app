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

/// Elements whose content is text, never markup (the tokenizer skips them whole).
/// `noscript` too: html5ever parses with scripting enabled.
const RAW_TEXT: &[&str] = &[
    "script", "style", "textarea", "title", "xmp", "iframe", "noembed", "noframes", "noscript",
];
/// An end tag cannot reach across these (the "has an element in scope" boundaries).
const SCOPE_BOUNDARY: &[&str] = &[
    "applet", "caption", "html", "table", "td", "th", "marquee", "object", "template", "svg",
    "math",
];
/// Formatting elements: the adoption agency may do anything, so their end tag
/// counts only when it closes the innermost open element.
const FORMATTING: &[&str] = &[
    "a", "b", "big", "code", "em", "font", "i", "nobr", "s", "small", "strike", "strong", "tt", "u",
];
/// End tags that pop everything above their match (when in scope).
const POP_TO_MATCH: &[&str] = &[
    "address",
    "article",
    "aside",
    "blockquote",
    "button",
    "center",
    "details",
    "dialog",
    "dir",
    "div",
    "dl",
    "fieldset",
    "figcaption",
    "figure",
    "footer",
    "header",
    "hgroup",
    "listing",
    "main",
    "menu",
    "nav",
    "ol",
    "pre",
    "search",
    "section",
    "summary",
    "table",
    "ul",
];
/// Elements a generic end tag (`</span>`) may close through: anything else
/// above it is a "special" element that makes the parser ignore the end tag.
const PHRASING: &[&str] = &[
    "span", "abbr", "cite", "q", "label", "sub", "sup", "kbd", "samp", "var", "mark", "time",
    "bdi", "bdo", "data", "dfn", "ruby", "rt", "rp", "a", "b", "big", "code", "em", "font", "i",
    "nobr", "s", "small", "strike", "strong", "tt", "u",
];

/// Stack marker: the document fragment that holds a `<template>`'s children.
const TEMPLATE_CONTENT: &str = "#template-content";

fn is_ws(c: u8) -> bool {
    matches!(c, b' ' | b'\t' | b'\n' | 0x0c | b'\r')
}

/// HTML tag name starting at `from`: up to whitespace, `/` or `>`, lowercased.
fn tag_name(b: &[u8], from: usize) -> (String, usize) {
    let end = b[from..]
        .iter()
        .position(|&c| is_ws(c) || c == b'/' || c == b'>')
        .map_or(b.len(), |n| from + n);
    (
        String::from_utf8_lossy(&b[from..end]).to_ascii_lowercase(),
        end,
    )
}

/// Index just past the `>` closing a tag whose attributes start at `j`. Quoted
/// values may contain `<` and `>`, exactly as the HTML tokenizer reads them.
fn skip_attrs(b: &[u8], mut j: usize) -> usize {
    let n = b.len();
    loop {
        while j < n && (is_ws(b[j]) || b[j] == b'/') {
            j += 1;
        }
        if j >= n {
            return n;
        }
        if b[j] == b'>' {
            return j + 1;
        }
        j += 1; // the first name byte, even a `=`
        while j < n && !(is_ws(b[j]) || matches!(b[j], b'/' | b'>' | b'=')) {
            j += 1;
        }
        while j < n && is_ws(b[j]) {
            j += 1;
        }
        if j < n && b[j] == b'=' {
            j += 1;
            while j < n && is_ws(b[j]) {
                j += 1;
            }
            match b.get(j) {
                Some(&q) if q == b'"' || q == b'\'' => {
                    j = b[j + 1..]
                        .iter()
                        .position(|&c| c == q)
                        .map_or(n, |p| j + p + 2);
                }
                _ => {
                    while j < n && !is_ws(b[j]) && b[j] != b'>' {
                        j += 1;
                    }
                }
            }
        }
    }
}

/// Index just past the first `>` at or after `from` (a bogus comment).
fn skip_to_gt(b: &[u8], from: usize) -> usize {
    let from = from.min(b.len());
    b[from..]
        .iter()
        .position(|&c| c == b'>')
        .map_or(b.len(), |p| from + p + 1)
}

/// Index just past the `<!--` comment that starts at `i`.
fn skip_comment(b: &[u8], i: usize) -> usize {
    let from = (i + 4).min(b.len());
    if b[from..].starts_with(b">") {
        return from + 1;
    }
    if b[from..].starts_with(b"->") {
        return from + 2;
    }
    (from..b.len())
        .find_map(|k| {
            if b[k..].starts_with(b"-->") {
                Some(k + 3)
            } else if b[k..].starts_with(b"--!>") {
                Some(k + 4)
            } else {
                None
            }
        })
        .unwrap_or(b.len())
}

/// Index just past the end tag (`</name` + delimiter + attributes) of a
/// raw-text element whose content starts at `from`, plus whether a script's
/// `<!--` ... `<script` double escape made its true end uncertain.
fn skip_raw_text(b: &[u8], from: usize, name: &str) -> (usize, bool) {
    let close = format!("</{name}");
    let mut k = from;
    while k + close.len() <= b.len() {
        let hit = b[k..k + close.len()].eq_ignore_ascii_case(close.as_bytes());
        let after = b.get(k + close.len()).copied();
        if hit && after.is_none_or(|c| is_ws(c) || c == b'/' || c == b'>') {
            let body = &b[from..k];
            let escaped = name == "script"
                && body.windows(4).any(|w| w == b"<!--")
                && body.windows(7).any(|w| w.eq_ignore_ascii_case(b"<script"));
            return (skip_attrs(b, k + close.len()), escaped);
        }
        k += 1;
    }
    (b.len(), false)
}

/// Apply an end tag to the open-element stack the way html5ever would, but
/// never closing MORE than it does: an end tag it ignores must not shrink the
/// count (overestimating depth is safe, underestimating is the bypass).
fn close(open: &mut Vec<String>, name: &str) {
    let Some(at) = open.iter().rposition(|n| n == name) else {
        return;
    };
    let above = &open[at + 1..];
    let closes = if FORMATTING.contains(&name) {
        above.is_empty()
    } else if POP_TO_MATCH.contains(&name) {
        !above.iter().any(|n| SCOPE_BOUNDARY.contains(&n.as_str()))
    } else {
        above.iter().all(|n| PHRASING.contains(&n.as_str()))
    };
    if closes {
        // Formatting elements closed along the way are reconstructed by the
        // parser on the next insertion (up to 3 identical ones are kept).
        let mut reopened: Vec<String> = Vec::new();
        for n in open[at + 1..]
            .iter()
            .filter(|n| FORMATTING.contains(&n.as_str()))
        {
            if reopened.iter().filter(|r| *r == n).count() < 3 {
                reopened.push(n.clone());
            }
        }
        open.truncate(at);
        open.extend(reopened);
        // A template's content is one more node level (see `cap_markup`).
        if name == "template" && open.last().is_some_and(|n| n == TEMPLATE_CONTENT) {
            open.pop();
        }
    }
}

/// `html` cut before the `MAX_TAGS`-th tag, or before nesting exceeds
/// `MAX_DEPTH` (always a char boundary: it cuts at a `<`). The tokenizer rules
/// are mirrored (tag names, quoted attributes, comments, raw text) and open
/// elements tracked by name, because html5ever ignores end tags that close
/// nothing and a plain counter is bypassed by `<div></x>`, `</div-x>`,
/// `<div><marquee></div>`, `<b><div></b>`, a `</div>` inside an attribute...
pub(crate) fn cap_markup(html: &str) -> &str {
    let b = html.as_bytes();
    let (mut pos, mut tags, mut blind) = (0, 0usize, false);
    let mut open: Vec<String> = Vec::new();
    while let Some(off) = html[pos..].find('<') {
        let i = pos + off;
        pos = i + 1;
        tags += 1;
        if tags > MAX_TAGS {
            return &html[..i];
        }
        match b.get(i + 1) {
            Some(b'/') if b.get(i + 2).is_some_and(u8::is_ascii_alphabetic) => {
                let (name, end) = tag_name(b, i + 2);
                pos = skip_attrs(b, end);
                if !blind {
                    close(&mut open, &name);
                }
            }
            Some(b'/' | b'?') => pos = skip_to_gt(b, i + 2),
            Some(b'!') if b[i + 2..].starts_with(b"--") => pos = skip_comment(b, i),
            Some(b'!') => {
                // ponytail: inside svg/math, CDATA hides end tags until `]]>`; rather than
                // track foreign content, stop honouring end tags (depth only overestimates).
                blind |= b[i + 2..].starts_with(b"[CDATA[");
                pos = skip_to_gt(b, i + 2);
            }
            Some(c) if c.is_ascii_alphabetic() => {
                let (name, end) = tag_name(b, i + 1);
                pos = skip_attrs(b, end);
                if name == "plaintext" {
                    return html;
                }
                if RAW_TEXT.contains(&name.as_str()) {
                    let (next, escaped) = skip_raw_text(b, pos, &name);
                    pos = next;
                    blind |= escaped;
                } else if !FLAT.contains(&name.as_str()) {
                    if name == "template" {
                        open.push(TEMPLATE_CONTENT.into());
                    }
                    open.push(name);
                    if open.len() > MAX_DEPTH {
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
pub(crate) fn is_invisible(c: char) -> bool {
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
