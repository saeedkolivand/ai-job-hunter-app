use super::*;

fn u(s: &str) -> Url {
    Url::parse(s).unwrap()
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
    let got: Vec<String> = pick_links(&u("https://acme.de/"), NAV)
        .iter()
        .map(|l| l.path().to_string())
        .collect();
    assert_eq!(got.len(), MAX_PAGES - 1);
    assert_eq!(
        got[0], "/impressum",
        "imprint first, www. variance allowed, fragment stripped"
    );
    assert_eq!(got[1], "/kontakt", "contact second, duplicates dropped");
    assert!(got[2..]
        .iter()
        .all(|p| ["/ueber-uns/team", "/about", "/legal", "/people"].contains(&p.as_str())));
    assert!(!got.iter().any(|p| p.ends_with(".pdf")));
}

#[test]
fn anchor_text_alone_can_match() {
    let got = pick_links(
        &u("https://acme.de/"),
        r#"<a href="/p/42">Our Team</a><a href="/p/43">Blog</a>"#,
    );
    assert_eq!(got.len(), 1);
    assert_eq!(got[0].path(), "/p/42");
}

#[test]
fn other_hosts_and_schemes_are_ignored() {
    let html = r#"<a href="https://evil.com/impressum">x</a><a href="ftp://acme.de/kontakt">y</a><a href="//cdn.other.net/kontakt">z</a>"#;
    assert!(pick_links(&u("https://acme.de/"), html).is_empty());
}

#[test]
fn robots_longest_match_and_star_group() {
    let robots = "User-agent: googlebot\nDisallow: /\n\nUser-agent: *\nDisallow: /private\nDisallow: /kontakt # tmp\nAllow: /kontakt/open\n";
    assert!(robots_allows(robots, "/"));
    assert!(robots_allows(robots, "/impressum"));
    assert!(!robots_allows(robots, "/private/x"));
    assert!(!robots_allows(robots, "/kontakt"));
    assert!(
        robots_allows(robots, "/kontakt/open"),
        "longer Allow beats Disallow"
    );
}

#[test]
fn robots_edge_cases() {
    assert!(robots_allows("", "/anything"));
    assert!(
        robots_allows("User-agent: *\nDisallow:\n", "/x"),
        "empty Disallow allows all"
    );
    assert!(
        !robots_allows("User-agent: bot\nUser-agent: *\nDisallow: /\n", "/x"),
        "stacked UAs share rules"
    );
    assert!(
        robots_allows("User-agent: bot\nDisallow: /\n", "/x"),
        "named group does not apply to us"
    );
}

#[tokio::test]
async fn ssrf_targets_are_refused_without_visiting_anything() {
    for target in [
        "http://127.0.0.1/",
        "http://10.0.0.1/",
        "http://[::1]/",
        "http://169.254.169.254/",
    ] {
        let out = crawl(&u(target)).await;
        assert!(out.pages.is_empty(), "{target}");
        assert_eq!(out.warnings.len(), 1, "{target}");
    }
}
