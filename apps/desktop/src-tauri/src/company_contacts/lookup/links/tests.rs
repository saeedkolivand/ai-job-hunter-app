use std::time::{Duration, Instant};

use super::*;

fn u(s: &str) -> Url {
    Url::parse(s).unwrap()
}

fn paths(base: &str, html: &str) -> Vec<String> {
    pick_links(&u(base), html)
        .iter()
        .map(|l| match l.query() {
            Some(q) => format!("{}?{q}", l.path()),
            None => l.path().to_string(),
        })
        .collect()
}

// Link markup modelled on real German company nav bars (inovex/tarent/sipgate).
const NAV: &str = r##"<nav>
  <a href="/jobs/">Jobs</a>
  <a href="/produkte">Produkte</a>
  <a href="/kontakt">Kontakt</a>
  <a href="https://www.acme.de/impressum#top">Impressum</a>
  <a href="/ueber-uns/team">Über uns</a>
  <a href="https://other.com/contact">Contact (other host)</a>
  <a href="mailto:info@acme.de">Mail</a>
  <a href="/kontakt?x=1">Kontakt again</a>
  <a href="/files/team.pdf">Team PDF</a>
  <a href="javascript:void(0)">About</a>
  <a href="/">Home</a>
  <a href="/karriere">Karriere</a>
  <a href="/about">About</a>
  <a href="/legal">Legal</a>
  <a href="/people">People</a>
</nav>"##;

#[test]
fn links_are_ranked_same_site_deduped_and_capped() {
    let got = paths("https://acme.de/", NAV);
    assert_eq!(got.len(), MAX_PAGES - 1);
    assert_eq!(
        got[0], "/impressum",
        "imprint first, www. variance allowed, fragment stripped"
    );
    assert_eq!(got[1], "/kontakt", "contact second");
    assert_eq!(got[2], "/kontakt?x=1", "query variants are distinct pages");
    assert!(!got.iter().any(|p| p.ends_with(".pdf")));
}

#[test]
fn anchor_text_alone_can_match() {
    let got = paths(
        "https://acme.de/",
        r#"<a href="/p/42">Our Team</a><a href="/p/43">Blog</a>"#,
    );
    assert_eq!(got, ["/p/42"]);
}

#[test]
fn umlaut_anchor_variants_match() {
    for label in ["Über uns", "über uns", "Ueber uns", "Ueberuns", "ÜBER UNS"] {
        let html = format!(r#"<a href="/p/1">{label}</a>"#);
        assert_eq!(paths("https://acme.de/", &html), ["/p/1"], "{label}");
    }
    for href in ["/ueber_uns", "/ueberuns", "/%C3%BCber-uns", "/über-uns"] {
        let html = format!(r#"<a href="{href}">x</a>"#);
        assert_eq!(paths("https://acme.de/", &html).len(), 1, "{href}");
    }
}

#[test]
fn whole_tokens_only() {
    let html = r#"<a href="/steam">Steam</a><a href="/teamwork-tools">Tools</a>
      <a href="/aboutface">x</a><a href="/jobsite">x</a><a href="/our-team/berlin">x</a>"#;
    assert_eq!(paths("https://acme.de/", html), ["/our-team/berlin"]);
}

#[test]
fn blog_paths_are_demoted() {
    let html = r#"<a href="/blog/jobs-report">x</a><a href="/jobs">Jobs</a>"#;
    assert_eq!(
        paths("https://acme.de/", html),
        ["/jobs", "/blog/jobs-report"],
        "weak match ranks after the real page"
    );
}

#[test]
fn wordpress_query_links_survive() {
    let html = r#"<a href="/?page_id=2">Impressum</a><a href="/?page_id=2">Impressum</a><a href="/?page_id=9">Kontakt</a>"#;
    assert_eq!(
        paths("https://acme.de/", html),
        ["/?page_id=2", "/?page_id=9"]
    );
}

#[test]
fn base_href_is_honoured() {
    let html = r#"<head><base href="/de/"></head><a href="kontakt">x</a>"#;
    assert_eq!(paths("https://acme.de/", html), ["/de/kontakt"]);
}

#[test]
fn other_hosts_and_schemes_are_ignored() {
    let html = r#"<a href="https://evil.com/impressum">x</a><a href="ftp://acme.de/kontakt">y</a><a href="//cdn.other.net/kontakt">z</a>"#;
    assert!(paths("https://acme.de/", html).is_empty());
}

#[test]
fn never_returns_the_base_page_itself() {
    let html = r#"<a href="/kontakt/">x</a>"#;
    assert!(paths("https://acme.de/kontakt", html).is_empty());
}

#[test]
fn thirty_thousand_anchors_finish_quickly() {
    let mut html = String::from("<body>");
    for i in 0..30_000 {
        html.push_str(&format!(r#"<a href="/p/{i}">Impressum {i}</a>"#));
    }
    let t = Instant::now();
    let got = pick_links(&u("https://acme.de/"), &html);
    assert_eq!(got.len(), MAX_PAGES - 1);
    assert!(t.elapsed() < Duration::from_secs(1), "{:?}", t.elapsed());
}

#[test]
fn a_page_linked_twice_keeps_its_best_rank() {
    let html =
        r#"<a href="/p/1">Our Team</a><a href="/kontakt">Kontakt</a><a href="/p/1">Impressum</a>"#;
    assert_eq!(paths("https://acme.de/", html), ["/p/1", "/kontakt"]);
}

#[test]
fn the_news_page_is_the_shallowest_same_site_blog_or_press_link() {
    let html = r##"<a href="/blog/2026/big-launch-news">Launch</a>
        <a href="https://other.example/blog">Their blog</a>
        <a href="/presse">Presse</a><a href="/blog">Blog</a><a href="/kontakt">Kontakt</a>"##;
    let got = pick_news_link(&u("https://acme.de/"), html).unwrap();
    // `/presse` and `/blog` are equally shallow: document order wins.
    assert_eq!(got.path(), "/presse");
}

#[test]
fn no_news_link_means_none_and_substrings_do_not_count() {
    let html = r#"<a href="/newsletter-signup">Sign up</a><a href="/blogger-tools">Tools</a>
        <a href="/files/news.pdf">PDF</a><a href="/">Home</a>"#;
    assert_eq!(pick_news_link(&u("https://acme.de/"), html), None);
    // The page itself is never its own news page.
    assert_eq!(
        pick_news_link(&u("https://acme.de/blog"), r#"<a href="/blog/">Blog</a>"#),
        None
    );
}

#[test]
fn anchors_keep_every_http_host_and_resolve_relative_links() {
    let got = anchors(
        &u("https://acme.de/team/"),
        r##"<a href="../jobs">J</a><a href="https://github.com/acme#x">G</a>
        <a href="mailto:a@b.c">M</a><a href="tel:1">T</a>"##,
    );
    let urls: Vec<&str> = got.iter().map(|(u, _)| u.as_str()).collect();
    assert_eq!(urls, ["https://acme.de/jobs", "https://github.com/acme"]);
}
