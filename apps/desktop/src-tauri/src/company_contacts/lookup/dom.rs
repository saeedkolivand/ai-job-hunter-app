//! Bounded HTML handling for untrusted pages: a markup-size cap before parsing
//! and a single-pass visible-text walk that skips hidden content.

use scraper::{ElementRef, Html, Node};

mod cap;
pub(crate) use cap::cap_markup;
#[cfg(test)]
use cap::{MAX_DEPTH, MAX_TAGS};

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

/// Control, zero-width, bidi-override, soft-hyphen, word-joiner, BOM and Unicode
/// tag characters: invisible to a reader but usable to smuggle or reorder text
/// for a later AI prompt (tag characters U+E0000.. encode a hidden ASCII message).
pub(crate) fn is_invisible(c: char) -> bool {
    (c.is_control() && !c.is_whitespace())
        || matches!(
            c,
            '\u{00AD}'
                | '\u{061C}'
                | '\u{180E}'
                | '\u{200B}'..='\u{200F}'
                | '\u{202A}'..='\u{202E}'
                | '\u{2060}'..='\u{2064}'
                | '\u{2066}'..='\u{2069}'
                | '\u{FEFF}'
                | '\u{E0000}'..='\u{E007F}'
        )
}

/// Elements that start a new line of text: a separator goes around them, while
/// inline elements join their text directly (`<span>jane.</span><span>doe</span>`).
const BLOCK: &[&str] = &[
    "address",
    "article",
    "aside",
    "blockquote",
    "body",
    "br",
    "caption",
    "dd",
    "details",
    "dialog",
    "div",
    "dl",
    "dt",
    "fieldset",
    "figcaption",
    "figure",
    "footer",
    "form",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "header",
    "hr",
    "html",
    "li",
    "main",
    "nav",
    "ol",
    "option",
    "p",
    "pre",
    "section",
    "summary",
    "table",
    "tbody",
    "td",
    "tfoot",
    "th",
    "thead",
    "title",
    "tr",
    "ul",
];

/// Visible text in document order, whitespace-collapsed, hidden subtrees
/// skipped. One iterative DFS (no per-node ancestor walk, no recursion); `None`
/// on the stack is the separator that closes a block element.
pub(crate) fn visible_text(doc: &Html) -> String {
    let mut out = String::new();
    let mut stack = vec![Some(doc.tree.root())];
    while let Some(item) = stack.pop() {
        let Some(node) = item else {
            out.push(' ');
            continue;
        };
        match node.value() {
            Node::Text(t) => out.extend(t.chars().filter(|c| !is_invisible(*c))),
            Node::Element(el) => {
                if ElementRef::wrap(node).is_some_and(|e| is_hidden(&e)) {
                    continue;
                }
                if BLOCK.contains(&el.name()) {
                    out.push(' ');
                    stack.push(None);
                }
                stack.extend(node.children().rev().map(Some));
            }
            Node::Document | Node::Fragment => stack.extend(node.children().rev().map(Some)),
            _ => {}
        }
    }
    out.split_whitespace().collect::<Vec<_>>().join(" ")
}

#[cfg(test)]
mod tests;
