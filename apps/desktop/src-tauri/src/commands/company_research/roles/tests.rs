//! `careers_gitlab.html` is a REAL page (https://about.gitlab.com/jobs/all-jobs/,
//! captured 2026-12-03, scripts and styles stripped): its job links point at a
//! Greenhouse board.

use std::collections::HashMap;

use super::*;
use crate::company_contacts::lookup::anchors_of_page;

fn posting(title: &str, location: Option<&str>) -> JobPosting {
    JobPosting {
        id: title.into(),
        external_id: None,
        title: title.into(),
        company: "Acme".into(),
        location: location.map(str::to_string),
        url: format!("https://boards.greenhouse.io/acme/jobs/{}", title.len()),
        source: "greenhouse".into(),
        description: Some("long text".into()),
        requirements: None,
        posted_at: None,
        captured_at: 0,
        extra: HashMap::new(),
    }
}

#[test]
fn finds_the_board_in_a_real_careers_page() {
    let links = anchors_of_page(
        "https://about.gitlab.com/jobs/all-jobs/",
        include_str!("../../../company_contacts/research/fixtures/careers_gitlab.html"),
    );
    let (board, link) = find_board(&links, |_| true).expect("the page links to a Greenhouse board");
    assert_eq!(
        (board.ats.as_str(), board.slug.as_str()),
        ("greenhouse", "gitlabcrm")
    );
    assert!(link.as_str().contains("greenhouse.io/gitlabcrm"));
}

#[test]
fn no_board_link_means_no_board() {
    let links = [
        Url::parse("https://acme.example/jobs").unwrap(),
        Url::parse("https://github.com/acme").unwrap(),
        Url::parse("https://evil-greenhouse.io/acme").unwrap(),
    ];
    assert!(find_board(&links, |_| true).is_none());
}

#[test]
fn roles_are_capped_but_the_total_is_kept() {
    let postings: Vec<_> = (0..45)
        .map(|i| posting(&format!("Dev {i}"), None))
        .collect();
    let (total, roles) = roles_of(postings);
    assert_eq!((total, roles.len()), (45, MAX_ROLES));
    assert_eq!(roles[0].location, "");
}

#[test]
fn a_role_carries_only_title_location_and_url() {
    let (_, roles) = roles_of(vec![posting("Rust Engineer", Some("Berlin"))]);
    assert_eq!(
        roles,
        [Role {
            title: "Rust Engineer".into(),
            location: "Berlin".into(),
            url: "https://boards.greenhouse.io/acme/jobs/13".into(),
        }]
    );
}

#[test]
fn the_board_input_asks_for_one_company_and_no_keyword() {
    let i = input_for("acme");
    assert_eq!(i.companies, ["acme"]);
    assert!(i.query.is_empty() && i.pages == 1);
}

#[test]
fn every_ats_the_extractor_knows_has_a_registered_scraper() {
    for ats in [
        "greenhouse",
        "lever",
        "ashby",
        "smartrecruiters",
        "personio",
        "workable",
        "recruitee",
        "breezy",
        "bamboohr",
        "pinpoint",
        "rippling",
    ] {
        assert!(
            boards::get(ats).is_some_and(|s| s.requires_company()),
            "{ats}"
        );
    }
}
