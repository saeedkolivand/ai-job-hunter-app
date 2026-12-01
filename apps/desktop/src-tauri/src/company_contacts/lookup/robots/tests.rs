use super::*;

fn star(rules: &str) -> String {
    format!("User-agent: *\n{rules}\n")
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

#[test]
fn wildcard_query_rule() {
    let r = star("Disallow: /*?");
    assert!(!robots_allows(&r, "/?page_id=2"));
    assert!(!robots_allows(&r, "/kontakt?x=1"));
    assert!(robots_allows(&r, "/kontakt"));
}

#[test]
fn end_anchor_rule() {
    let r = star("Disallow: /*.pdf$");
    assert!(!robots_allows(&r, "/files/a.pdf"));
    assert!(robots_allows(&r, "/files/a.pdf?x=1"), "$ anchors the end");
    assert!(robots_allows(&r, "/files/a.pdfx"));
    assert!(!robots_allows(&star("Disallow: /exact$"), "/exact"));
    assert!(robots_allows(&star("Disallow: /exact$"), "/exact/more"));
}

#[test]
fn trailing_star_and_inner_star() {
    assert!(!robots_allows(
        &star("Disallow: /private*"),
        "/private-area/x"
    ));
    assert!(robots_allows(&star("Disallow: /private*"), "/public"));
    let r = star("Disallow: /a*b");
    assert!(!robots_allows(&r, "/a/zz/b"));
    assert!(!robots_allows(&r, "/ab"));
    assert!(robots_allows(&r, "/a/zz/c"));
    assert!(robots_allows(&r, "/b"));
}

#[test]
fn longest_match_wins_and_allow_wins_ties() {
    let r = star("Disallow: /*.html\nAllow: /kontakt.html");
    assert!(robots_allows(&r, "/kontakt.html"), "longer Allow wins");
    assert!(!robots_allows(&r, "/x.html"));
    let tie = star("Disallow: /p*\nAllow: /p*");
    assert!(robots_allows(&tie, "/page"), "equal length: Allow wins");
    assert!(robots_allows(&star("Allow: /p*\nDisallow: /p*"), "/page"));
}

#[test]
fn multibyte_paths_do_not_panic() {
    let r = star("Disallow: /ü*é$");
    assert!(!robots_allows(&r, "/ü-x-é"));
    assert!(robots_allows(&r, "/ü-x-é2"));
}

#[test]
fn status_policy() {
    assert_eq!(
        robots_policy_from_status(200, Some("User-agent: *")),
        Some("User-agent: *".into())
    );
    assert_eq!(
        robots_policy_from_status(200, None),
        None,
        "unreadable body"
    );
    assert_eq!(robots_policy_from_status(404, None), Some(String::new()));
    assert_eq!(robots_policy_from_status(403, None), Some(String::new()));
    assert_eq!(robots_policy_from_status(500, None), None);
    assert_eq!(robots_policy_from_status(503, Some("x")), None);
    assert_eq!(robots_policy_from_status(302, None), None);
}

#[test]
fn huge_rule_files_stay_cheap() {
    let rules = "Disallow: /*a*a*a*a*a*a*a*a*b\n".repeat(50_000);
    let t = std::time::Instant::now();
    assert!(robots_allows(
        &star(&rules),
        &format!("/{}", "a".repeat(2000))
    ));
    assert!(t.elapsed() < std::time::Duration::from_secs(1));
}
