use std::time::{Duration, Instant};

use super::*;

fn text(html: &str) -> String {
    visible_text(&parse(html))
}

#[test]
fn hidden_content_is_skipped() {
    let html = r#"<p>shown</p>
      <div hidden>h1</div><div aria-hidden="true">h2</div>
      <div style="color:red; DISPLAY : none">h3</div><span style="visibility:hidden">h4</span>
      <template><p>h5</p></template><noscript>h6</noscript><script>h7</script><style>h8</style>
      <div hidden><p>nested <b>h9</b></p></div><p>also shown</p>"#;
    assert_eq!(text(html), "shown also shown");
}

#[test]
fn control_and_bidi_characters_are_stripped() {
    let html = "<p>a\u{202E}b\u{200B}c\u{2066}d\u{0007}e\u{200F}f</p>";
    assert_eq!(text(html), "abcdef");
}

#[test]
fn cap_markup_cuts_at_a_tag_boundary() {
    let html = format!("{}é<b>", "<br>".repeat(MAX_TAGS + 5));
    let capped = cap_markup(&html);
    assert_eq!(capped.matches('<').count(), MAX_TAGS);
    assert!(capped.ends_with('>'));
    assert_eq!(cap_markup("<p>ok</p>"), "<p>ok</p>");
}

#[test]
fn cap_markup_cuts_where_nesting_explodes_but_not_for_sloppy_html() {
    let deep = format!("{}x", "<div>".repeat(MAX_DEPTH * 3));
    assert_eq!(cap_markup(&deep).matches('<').count(), MAX_DEPTH);
    let sloppy = format!("<ul>{}", "<li>item<p>para".repeat(5_000));
    assert_eq!(cap_markup(&sloppy), sloppy, "unclosed p/li are not nesting");
    let balanced = "<div>a</div>".repeat(MAX_DEPTH * 3);
    assert_eq!(cap_markup(&balanced), balanced);
}

/// Deepest element nesting of the tree html5ever really built.
fn real_depth(doc: &Html) -> usize {
    let mut deepest = 0;
    let mut stack = vec![(doc.tree.root(), 0usize)];
    while let Some((node, d)) = stack.pop() {
        deepest = deepest.max(d);
        stack.extend(node.children().map(|c| (c, d + 1)));
    }
    deepest
}

const SIPGATE: &str = include_str!("../extract/fixtures/sipgate_impressum.html");

/// Each pattern makes html5ever ignore an end tag that a naive scanner counts
/// as closing something, so the real tree nests as deep as the repeat count.
#[test]
fn end_tags_the_parser_ignores_never_defeat_the_depth_cap() {
    let patterns = [
        "<div></x>",
        "<div></div-x>",
        "<div></div\u{e9}>",
        "<div><marquee></div>",
        "<b><div></b>",
        "<span><div></span>",
        "<div></body>",
        "<h1><div></h2>",
        "<div a=\"</div>\">",
        "<div a='</div>'>",
        "<div><!-- </div> -->",
        "<div><? </div> >",
        "<div></ ></div>",
        "<div><textarea></div></textarea>",
        "<div><title></div></title>",
        "<div><script></scriptx></div></script>",
        "<div><script><!--<script></script></div>-->",
        "<div><svg></div>",
        "<div><table></div>",
        "<div><template></div>",
        "<span><b></span>x",
        "<div><noscript></div></noscript>",
        "<svg><![CDATA[</svg>]]><g>",
        // foreign content: no raw-text / plaintext / flat shortcuts
        "<svg><title><div>",
        "<svg><plaintext><g>",
        "<svg><option>",
        "<math><style><mrow>",
        // HTML breakout tags leave foreign content and ignore `/>`
        "<svg><div/>",
        "<math><p/>",
        "<svg><g/><span/>",
        "<svg><div/></svg>",
        "<math><p/></math>",
        // ...and the parser stays in HTML after them, so later `/>` is ignored too
        "<svg><div/><g/><g/><g/><g/><g/><g/><g/><g/>",
        "<math><p/><x/><x/><x/><x/><x/><x/><x/><x/>",
        "<svg><font color=red/><g/><g/><g/><g/>",
        // integration points: their children are HTML
        "<svg><foreignObject><g/><g/><g/><g/>",
        "<svg><desc><title><div>",
        // ...per namespace: a math `title` is not one, annotation-xml depends on encoding
        "<math><title><title><div>",
        "<math><annotation-xml encoding=\"text/html\"><x/><x/><x/>",
        "<math><mi><g/><g/><g/>",
    ];
    for pat in patterns {
        let html = pat.repeat(20_000 / pat.matches('<').count().max(1));
        let t = Instant::now();
        let capped = cap_markup(&html);
        let doc = Html::parse_document(capped);
        let elapsed = t.elapsed();
        let depth = real_depth(&doc);
        assert!(depth <= MAX_DEPTH + 50, "{pat:?}: real depth {depth}");
        assert!(elapsed < Duration::from_secs(1), "{pat:?}: {elapsed:?}");
    }
}

#[test]
fn a_sloppy_real_page_is_not_truncated() {
    let sloppy = "<div><span>x<li>y<p>z<b>w</div>".repeat(600);
    let html = format!("<html><body><ul>{sloppy}</ul><footer>{SIPGATE}</footer></body></html>");
    assert_eq!(cap_markup(&html), html, "nothing may be cut");
    let out = text(&html);
    assert!(out.contains("Geschäftsführung"), "footer survives");
    assert!(out.contains("info@sipgate.de"));
}

#[test]
fn cap_markup_ignores_angle_brackets_inside_scripts() {
    let js = "for(i=0;i<n;i++){a<b;x<y}".repeat(MAX_DEPTH * 2);
    let html = format!("<script>{js}</SCRIPT><p>after</p>");
    assert_eq!(cap_markup(&html), html);
}

#[test]
fn hundred_thousand_nested_divs_finish_quickly() {
    let html = format!("{}x{}", "<div>".repeat(100_000), "</div>".repeat(100_000));
    let t = Instant::now();
    let _ = text(&html);
    assert!(t.elapsed() < Duration::from_secs(1), "{:?}", t.elapsed());
}

#[test]
fn many_text_nodes_finish_quickly() {
    let html = "<p>word</p>".repeat(15_000);
    let t = Instant::now();
    let out = text(&html);
    assert!(out.starts_with("word word"));
    assert!(t.elapsed() < Duration::from_secs(1), "{:?}", t.elapsed());
}

#[test]
fn inline_elements_join_text_and_blocks_separate_it() {
    assert_eq!(
        text("<p><span>jane.</span><span>doe@acme.de</span></p>"),
        "jane.doe@acme.de"
    );
    assert_eq!(text("<p>a <b>b</b>c</p><p>d</p>"), "a bc d");
    assert_eq!(text("x<br>y<div>z</div>w"), "x y z w");
    assert_eq!(text("<table><tr><td>a</td><td>b</td></tr></table>"), "a b");
}

#[test]
fn inline_svg_icons_are_not_truncated() {
    let icon = r##"<svg viewBox="0 0 8 8"><g><path d="M0"/><circle r="1" /><use href="#a"></use></g></svg>"##;
    let html = format!("<body>{}</body>", icon.repeat(2_000));
    assert_eq!(cap_markup(&html), html);
}

#[test]
fn smuggling_characters_are_invisible_and_dropped_from_text() {
    for c in [
        '\u{AD}',
        '\u{61C}',
        '\u{180E}',
        '\u{2060}',
        '\u{2064}',
        '\u{FEFF}',
        '\u{E0041}',
        '\u{E007F}',
    ] {
        assert!(is_invisible(c), "U+{:X}", c as u32);
    }
    assert!(
        !is_invisible('a') && !is_invisible(' ') && !is_invisible('\u{2065}') && !is_invisible('ä')
    );
    let html = format!("<p>ig{}nore{}</p>", '\u{E0041}', '\u{FEFF}');
    assert_eq!(visible_text(&parse(&html)), "ignore");
}
