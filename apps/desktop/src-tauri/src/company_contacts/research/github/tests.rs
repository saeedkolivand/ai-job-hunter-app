//! `github_org.json` / `github_repos.json` are REAL captures for the `zalando`
//! organisation (2026-12-03): `/orgs/zalando` and `/orgs/zalando/repos?sort=pushed&per_page=5`.

use super::*;

fn urls(v: &[&str]) -> Vec<Url> {
    v.iter().map(|u| Url::parse(u).unwrap()).collect()
}

#[test]
fn maps_the_real_org_and_repos() {
    let org: OrgJson = serde_json::from_str(include_str!("../fixtures/github_org.json")).unwrap();
    let repos: Vec<RepoJson> =
        serde_json::from_str(include_str!("../fixtures/github_repos.json")).unwrap();
    assert_eq!(org.kind, "Organization");
    let g = map(org, repos);
    assert_eq!(g.login, "zalando");
    assert_eq!(g.url, "https://github.com/zalando");
    assert!(g.public_repos > 0);
    assert_eq!(g.repos.len(), 5);
    assert!(g
        .repos
        .iter()
        .all(|r| r.url.starts_with("https://github.com/zalando/")));
    assert!(g.repos.iter().all(|r| r.pushed.len() == 10));
    assert!(g.languages.len() <= MAX_LANGUAGES);
}

#[test]
fn takes_the_org_from_the_first_account_link() {
    let links = urls(&[
        "https://www.acme.example/",
        "https://github.com/features/actions",
        "https://github.com/acme-corp/",
        "https://github.com/other",
    ]);
    assert_eq!(org_login(&links, |_| true).as_deref(), Some("acme-corp"));
    // The caller can skip a foreign org and take the next one.
    assert_eq!(
        org_login(&links, |l| l == "other").as_deref(),
        Some("other")
    );
    assert_eq!(
        org_login(&urls(&["https://github.com/orgs/Acme/people"]), |_| true).as_deref(),
        Some("Acme")
    );
}

#[test]
fn ignores_github_pages_foreign_hosts_and_bad_logins() {
    assert_eq!(
        org_login(&urls(&["https://github.com/sponsors/acme"]), |_| true),
        None
    );
    assert_eq!(org_login(&urls(&["https://github.com/"]), |_| true), None);
    assert_eq!(
        org_login(&urls(&["https://evil.example/github.com/acme"]), |_| true),
        None
    );
    assert_eq!(
        org_login(&urls(&["https://github.com/-bad-"]), |_| true),
        None
    );
    assert_eq!(
        org_login(&urls(&["https://github.com/a%2F..%2Fb"]), |_| true),
        None
    );
}

#[test]
fn counts_languages_most_used_first() {
    let org = OrgJson {
        login: "a".into(),
        html_url: "https://github.com/a".into(),
        description: None,
        public_repos: 3,
        kind: "Organization".into(),
    };
    let repo = |l: Option<&str>| RepoJson {
        name: "r".into(),
        html_url: "https://github.com/a/r".into(),
        description: None,
        language: l.map(str::to_string),
        pushed_at: None,
    };
    let g = map(
        org,
        vec![
            repo(Some("Go")),
            repo(Some("Rust")),
            repo(Some("Rust")),
            repo(None),
        ],
    );
    assert_eq!(g.languages, ["Rust", "Go"]);
    assert_eq!(g.repos[0].pushed, "");
}
