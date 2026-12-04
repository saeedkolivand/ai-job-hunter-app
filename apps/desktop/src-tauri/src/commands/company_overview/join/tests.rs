use serde_json::json;

use super::*;
use crate::applications::ApplicationStatus;

fn saved(id: i64, name: &str, website: &str) -> SavedCompany {
    SavedCompany {
        company: Company {
            id,
            name: name.into(),
            website: website.into(),
            address: String::new(),
            lat: None,
            lon: None,
            category: String::new(),
            osm_url: String::new(),
            created_at: 0,
        },
        contacts: Vec::new(),
        deleted_contacts: Vec::new(),
        research: None,
    }
}

fn app(id: &str, company: &str, applied_at: Option<u64>) -> Application {
    serde_json::from_value(json!({
        "id": id, "status": "applied", "appliedAt": applied_at, "createdAt": 5, "updatedAt": 9,
        "jobUrl": format!("https://jobs.example/{id}"), "board": "lever", "company": company,
        "title": "Engineer", "candidate": "", "answers": [], "brief": "",
        "nextActionAt": null,
    }))
    .unwrap()
}

fn referral(id: &str, company: &str) -> ReferralContact {
    serde_json::from_value(json!({
        "id": id, "jobUrl": "", "companyName": company, "personName": "Jo",
        "channel": "email", "status": "draft", "createdAt": 1, "updatedAt": 1,
    }))
    .unwrap()
}

fn board(slug: &str, name: Option<&str>, starred: bool) -> DiscoveredCompany {
    DiscoveredCompany {
        ats_kind: "greenhouse".into(),
        slug: slug.into(),
        display_name: name.map(String::from),
        seen_count: 1,
        starred,
        source: "harvest".into(),
    }
}

fn job(id: &str, company: &str, url: &str) -> Value {
    json!({"id": id, "company": company, "url": url, "title": "Dev", "source": "remotive",
           "location": "Berlin", "postedAt": 1_700_000_000_000_i64})
}

fn overview(name: &str, saved_rows: &[SavedCompany]) -> CompanyOverview {
    let known = identify(name, saved_rows).unwrap();
    let apps = [
        app("a1", "ACME GmbH", Some(100)),
        app("a2", "Acme", None),
        app("a3", "Other Corp", None),
    ];
    let referrals = [referral("r1", "Acme Inc."), referral("r2", "Someone Else")];
    let boards = [
        board("acme", None, true),
        board("other", Some("Other"), false),
        board("x1", Some("Acme"), false),
    ];
    let postings = [
        job("p1", "Acme", "https://remotive.com/1"),
        job("p2", "Other", "https://remotive.com/2"),
        job("p3", "Acme Ltd", "https://remotive.com/1"),
    ];
    build(
        name,
        &known,
        &apps,
        &referrals,
        &boards,
        postings.iter().filter_map(|p| posting(p, &known)).collect(),
    )
}

#[test]
fn different_spellings_of_one_name_join_across_every_store() {
    let o = overview("Acme", &[]);
    assert_eq!(o.key, "acme");
    let ids: Vec<_> = o.applications.iter().map(|a| a.id.as_str()).collect();
    assert_eq!(ids, ["a1", "a2"]);
    assert_eq!(o.applications[0].date, 100, "applied date wins");
    assert_eq!(o.applications[1].date, 5, "else the creation date");
    assert_eq!(
        o.outreach.iter().map(|r| r.id.as_str()).collect::<Vec<_>>(),
        ["r1"]
    );
    // p3 repeats p1's url (the same posting on another board): kept once.
    assert_eq!(
        o.postings.iter().map(|p| p.id.as_str()).collect::<Vec<_>>(),
        ["p1"]
    );
    assert_eq!(o.postings[0].board, "remotive");
    assert_eq!(o.postings[0].posted_at, Some(1_700_000_000_000));
    // Matched by slug and by display name; the unrelated board is left out.
    let slugs: Vec<_> = o
        .watched
        .iter()
        .map(|w| (w.slug.as_str(), w.starred))
        .collect();
    assert_eq!(slugs, [("acme", true), ("x1", false)]);
    assert_eq!((o.saved_company_id, o.website), (None, None));
}

#[test]
fn the_display_name_is_the_most_common_spelling_and_the_first_wins_a_tie() {
    let o = overview("acme", &[]);
    // "ACME GmbH", "Acme", "Acme Inc.", "Acme", "Acme Ltd", "Acme" -> "Acme" x3.
    assert_eq!(o.display_name, "Acme");
    assert_eq!(display_name(&["B", "A", "A", "B"], "x"), "B");
    assert_eq!(display_name(&[" ", ""], "Asked "), "Asked");
}

#[test]
fn a_saved_company_supplies_its_id_and_website() {
    let o = overview("acme gmbh", &[saved(7, "Acme", "https://acme.example")]);
    assert_eq!(o.saved_company_id, Some(7));
    assert_eq!(o.website.as_deref(), Some("https://acme.example"));
    assert_eq!(o.applications.len(), 2);
}

#[test]
fn a_saved_company_without_a_website_has_no_website() {
    let o = overview("Acme", &[saved(7, "Acme", "")]);
    assert_eq!((o.saved_company_id, o.website), (Some(7), None));
}

#[test]
fn a_shared_website_domain_joins_records_under_another_spelling() {
    // Two saved rows on one registrable domain are one company: "Initech"
    // records join the "Acme" page though the names do not normalize equal.
    let rows = [
        saved(1, "Acme", "https://www.acme.example"),
        saved(2, "Initech Holdings", "https://careers.acme.example/team"),
        saved(3, "Unrelated", "https://other.example"),
    ];
    let known = identify("Acme", &rows).unwrap();
    assert_eq!(known.keys, ["acme", "initech holdings"]);
    let o = build(
        "Acme",
        &known,
        &[
            app("a1", "Initech Holdings", None),
            app("a2", "Unrelated", None),
        ],
        &[],
        &[],
        Vec::new(),
    );
    assert_eq!(o.applications.len(), 1);
    assert_eq!(o.saved_company_id, Some(1));
}

#[test]
fn a_different_domain_does_not_join_and_a_blank_name_is_unknown() {
    let rows = [
        saved(1, "Acme", "https://acme.example"),
        saved(2, "Other", "https://other.example"),
    ];
    assert_eq!(identify("Acme", &rows).unwrap().keys, ["acme"]);
    assert!(identify("  ", &rows).is_none());
    assert!(
        identify("GmbH", &rows).is_none(),
        "a bare legal suffix names nothing"
    );
}

#[test]
fn lists_are_capped() {
    let known = identify("Acme", &[]).unwrap();
    let apps: Vec<_> = (0..MAX_ROWS + 5)
        .map(|i| app(&format!("a{i}"), "Acme", None))
        .collect();
    let o = build("Acme", &known, &apps, &[], &[], Vec::new());
    assert_eq!(o.applications.len(), MAX_ROWS);
}

#[test]
fn an_empty_company_has_empty_lists_and_the_asked_name() {
    let known = identify("Nobody Inc", &[]).unwrap();
    let o = build("Nobody Inc", &known, &[], &[], &[], Vec::new());
    assert_eq!(o.display_name, "Nobody Inc");
    assert!(o.applications.is_empty() && o.postings.is_empty());
    assert!(o.outreach.is_empty() && o.watched.is_empty());
}

#[test]
fn application_status_ids_are_passed_through() {
    let known = identify("Acme", &[]).unwrap();
    let o = build(
        "Acme",
        &known,
        &[app("a", "Acme", None)],
        &[],
        &[],
        Vec::new(),
    );
    assert_eq!(o.applications[0].status, ApplicationStatus::Applied.as_id());
}

#[test]
fn apply_links_are_not_capped_like_the_rows() {
    let known = identify("Acme", &[]).unwrap();
    let apps: Vec<_> = (0..MAX_ROWS + 1)
        .map(|i| app(&format!("a{i}"), "Acme", None))
        .collect();
    let links = apply_links(&known, &apps, &[]);
    assert_eq!(links.len(), MAX_ROWS + 1);
    assert_eq!(
        links.last().unwrap(),
        &format!("https://jobs.example/a{MAX_ROWS}")
    );
}

#[test]
fn job_board_websites_do_not_merge_companies() {
    let rows = [
        saved(1, "Acme", "https://jobs.lever.co/acme"),
        saved(2, "Other", "https://jobs.lever.co/other"),
    ];
    assert_eq!(identify("Acme", &rows).unwrap().keys, ["acme"]);
    let rows = [
        saved(1, "Acme", "https://acme.example"),
        saved(2, "Other", "https://jobs.lever.co/other"),
    ];
    assert_eq!(identify("Acme", &rows).unwrap().keys, ["acme"]);
}

#[test]
fn an_outreach_row_carries_its_recipient_email_or_empty() {
    let mut with: ReferralContact = referral("r1", "Acme");
    with.recipient_email = "jo@acme.example".into();
    let without = referral("r2", "Acme");
    let known = identify("Acme", &[]).unwrap();
    let o = build("Acme", &known, &[], &[with, without], &[], Vec::new());
    let emails: Vec<_> = o
        .outreach
        .iter()
        .map(|r| r.recipient_email.as_str())
        .collect();
    assert_eq!(emails, ["jo@acme.example", ""]);
}
