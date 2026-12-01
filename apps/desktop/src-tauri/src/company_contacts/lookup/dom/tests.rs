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
