use super::*;

fn sites(company: &str, links: &[&str]) -> Vec<String> {
    apply_url_sites(company, links)
}

#[test]
fn the_company_s_own_apply_host_is_suggested_as_its_registrable_domain() {
    assert_eq!(
        sites("Acme GmbH", &["https://careers.acme.com/jobs/1?utm=x"]),
        ["https://acme.com"]
    );
}

#[test]
fn job_board_and_ats_hosts_are_never_suggested() {
    let links = [
        "https://www.indeed.com/viewjob?jk=1",
        "https://www.linkedin.com/jobs/view/1",
        "https://boards.greenhouse.io/acme/jobs/1",
        "https://jobs.lever.co/acme/1",
        "https://acme.recruitee.com/o/dev",
        "https://apply.workable.com/acme/j/1",
        "https://acme.myworkdayjobs.com/en-US/x",
        "https://www.stepstone.de/acme",
        "https://remoteok.com/remote-jobs/acme-1",
        "ftp://acme.com/x",
        "not a url",
    ];
    assert!(sites("Acme", &links).is_empty());
}

#[test]
fn the_most_frequent_host_comes_first() {
    let links = [
        "https://acme-group.example/a",
        "https://acme.com/1",
        "https://acme.com/2",
    ];
    assert_eq!(
        sites("Acme", &links),
        ["https://acme.com", "https://acme-group.example"]
    );
}

#[test]
fn merge_dedupes_by_registrable_domain_prefers_apply_links_and_caps() {
    let out = merge(
        vec!["https://acme.com".into()],
        vec![
            "https://www.acme.com".into(),
            "https://a.example".into(),
            "https://b.example".into(),
            "https://c.example".into(),
        ],
    );
    let urls: Vec<_> = out.iter().map(|s| (s.url.as_str(), s.source)).collect();
    assert_eq!(
        urls,
        [
            ("https://acme.com", SuggestionSource::ApplyUrl),
            ("https://a.example", SuggestionSource::Wikidata),
            ("https://b.example", SuggestionSource::Wikidata),
        ]
    );
}

#[test]
fn the_wire_shape_uses_camel_case_sources() {
    let s = WebsiteSuggestion {
        url: "https://a.example".into(),
        source: SuggestionSource::ApplyUrl,
    };
    assert_eq!(
        serde_json::to_string(&s).unwrap(),
        r#"{"url":"https://a.example","source":"applyUrl"}"#
    );
}
