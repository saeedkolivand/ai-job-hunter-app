//! Store, backup, sync and reset behaviour of the cached research, and the
//! sanitizer every result passes through.

use serde_json::json;
use tempfile::TempDir;

use super::*;
use crate::company_contacts::{Company, CompanyContactStore, SavedContact};
use crate::data_store::{DataStore, SyncSection};

mod refresh;

fn open() -> (TempDir, CompanyContactStore) {
    let dir = TempDir::new().unwrap();
    let store = CompanyContactStore::open(dir.path()).unwrap();
    (dir, store)
}

fn saved(s: &CompanyContactStore, name: &str) -> i64 {
    let company = Company {
        id: 0,
        name: name.into(),
        website: format!("https://{}.example", name.to_lowercase()),
        address: String::new(),
        lat: None,
        lon: None,
        category: String::new(),
        osm_url: String::new(),
        created_at: 0,
    };
    let contact = SavedContact {
        id: 0,
        company_id: 0,
        name: "Ann".into(),
        role: "CTO".into(),
        email: String::new(),
        source: "manual".into(),
        source_url: String::new(),
        notes: String::new(),
        created_at: 0,
    };
    s.save(&company, &contact).unwrap().company_id
}

fn research(at: u64, summary: &str) -> CompanyResearch {
    CompanyResearch {
        fetched_at: at,
        website: "https://acme.example/".into(),
        pages_visited: vec!["https://acme.example/about".into()],
        brief: Some(Brief {
            summary: summary.into(),
            hooks: vec![Hook {
                text: "They ship weekly".into(),
                source_url: "https://acme.example/about".into(),
            }],
            ..Brief::default()
        }),
        news: vec![NewsItem {
            title: "Acme raises".into(),
            url: "https://news.example/a".into(),
            date: "2026-10-01".into(),
            domain: "news.example".into(),
        }],
        warnings: vec![ResearchWarning::new(ResearchWarningCode::BriefNoProvider)],
        ..CompanyResearch::default()
    }
}

#[test]
fn research_round_trips_and_a_rerun_overwrites() {
    let (_d, s) = open();
    let id = saved(&s, "Acme");
    assert_eq!(s.research(id).unwrap(), None);
    s.put_research(id, &research(1_000, "first")).unwrap();
    assert_eq!(s.research(id).unwrap(), Some(research(1_000, "first")));
    s.put_research(id, &research(2_000, "second")).unwrap();
    let got = s.research(id).unwrap().unwrap();
    assert_eq!(
        (got.fetched_at, got.brief.unwrap().summary.as_str()),
        (2_000, "second")
    );
}

#[test]
fn research_for_an_unknown_company_is_rejected() {
    let (_d, s) = open();
    assert!(s.put_research(99, &research(1, "x")).is_err());
}

#[test]
fn the_ui_list_leaves_research_out_but_backup_carries_it() {
    let (_d, src) = open();
    let id = saved(&src, "Acme");
    src.put_research(id, &research(5_000, "kept")).unwrap();
    assert!(src.list().unwrap()[0].research.is_none());

    let bundle = src.export();
    assert_eq!(bundle[0]["research"]["brief"]["summary"], "kept");

    let (_d2, dst) = open();
    assert_eq!(dst.import(&bundle).unwrap(), 1);
    let new_id = dst.list().unwrap()[0].company.id;
    assert_eq!(dst.research(new_id).unwrap(), Some(research(5_000, "kept")));
}

#[test]
fn restore_skips_an_invalid_research_without_aborting() {
    let (_d, src) = open();
    saved(&src, "Acme");
    let mut bundle = src.export();
    bundle[0]["research"] = json!({ "fetchedAt": 1, "website": "x", "pagesVisited": [],
        "brief": { "summary": "s", "hooks": [{ "text": "t", "sourceUrl": "javascript:alert(1)" }] } });
    let (_d2, dst) = open();
    dst.import(&bundle).unwrap();
    let id = dst.list().unwrap()[0].company.id;
    let got = dst.research(id).unwrap().unwrap();
    assert!(
        got.brief.unwrap().hooks.is_empty(),
        "non-http links are dropped"
    );
    assert_eq!(got.website, "");
}

#[test]
fn deleting_a_company_and_a_factory_reset_remove_its_research() {
    let (_d, s) = open();
    let (a, b) = (saved(&s, "Acme"), saved(&s, "Beta"));
    s.put_research(a, &research(1, "a")).unwrap();
    s.put_research(b, &research(1, "b")).unwrap();
    s.delete_company(a).unwrap();
    assert_eq!(s.research(a).unwrap(), None);
    s.clear_all().unwrap();
    assert!(s.export().as_array().unwrap().is_empty());
    let rows: i64 = s
        .conn
        .lock()
        .query_row("SELECT count(*) FROM company_research", [], |r| r.get(0))
        .unwrap();
    assert_eq!(rows, 0);
}

#[test]
fn sync_receive_keeps_the_newest_research() {
    let (_a, a) = open();
    let id = saved(&a, "Acme");
    a.put_research(id, &research(9_000, "newer")).unwrap();
    let rec = a.sync_records().unwrap().remove(0);

    let (_d, dst) = open();
    let local = saved(&dst, "Acme");
    dst.put_research(local, &research(1_000, "older")).unwrap();
    dst.upsert_record(&rec.id, &rec.payload).unwrap();
    assert_eq!(dst.research(local).unwrap().unwrap().fetched_at, 9_000);

    // An older received result never replaces a newer local one.
    dst.put_research(local, &research(20_000, "local")).unwrap();
    dst.upsert_record(&rec.id, &rec.payload).unwrap();
    assert_eq!(dst.research(local).unwrap().unwrap().fetched_at, 20_000);
}

#[test]
fn the_migration_creates_the_table_and_reopen_keeps_the_rows() {
    let dir = TempDir::new().unwrap();
    let id = {
        let s = CompanyContactStore::open(dir.path()).unwrap();
        let id = saved(&s, "Acme");
        s.put_research(id, &research(7, "x")).unwrap();
        id
    };
    let s = CompanyContactStore::open(dir.path()).unwrap();
    assert_eq!(s.research(id).unwrap().unwrap().fetched_at, 7);
}

#[test]
fn sanitizing_bounds_text_links_and_lists_and_is_idempotent() {
    let cut = clean::text(&format!("{} y", "x".repeat(999)), 1000);
    assert_eq!(cut, "x".repeat(999));
    assert_eq!(clean::text(&cut, 1000), cut);
    let long = "x".repeat(5_000);
    let r = CompanyResearch {
        website: "ftp://acme.example".into(),
        pages_visited: (0..30)
            .map(|i| format!("https://acme.example/{i}"))
            .collect(),
        brief: Some(Brief {
            summary: format!("Hi\u{202E}\u{200B}   there {long}"),
            products: (0..40).map(|i| format!("p{i}")).collect(),
            hooks: (0..9)
                .map(|i| Hook {
                    text: format!("h{i}"),
                    source_url: format!("https://acme.example/{i}"),
                })
                .collect(),
            ..Brief::default()
        }),
        open_roles: Some(OpenRoles {
            ats: "greenhouse".into(),
            slug: "acme".into(),
            board_url: "https://boards.greenhouse.io/acme".into(),
            total: 3,
            roles: (0..50)
                .map(|i| Role {
                    title: format!("Dev {i}"),
                    location: String::new(),
                    url: format!("https://boards.greenhouse.io/acme/jobs/{i}"),
                })
                .collect(),
        }),
        ..CompanyResearch::default()
    };
    let once = r.sanitized();
    assert_eq!(once.website, "");
    assert_eq!(once.pages_visited.len(), 10);
    let b = once.brief.as_ref().unwrap();
    assert!(b.summary.starts_with("Hi there x") && b.summary.len() <= 1000);
    assert_eq!((b.products.len(), b.hooks.len()), (10, 3));
    let roles = once.open_roles.as_ref().unwrap();
    assert_eq!((roles.roles.len(), roles.total), (20, 20));
    assert_eq!(once.clone().sanitized(), once);
}

#[test]
fn site_language_is_sanitized_and_absent_in_older_cached_research() {
    let with = |l: &str| CompanyResearch {
        site_language: Some(l.into()),
        ..CompanyResearch::default()
    };
    assert_eq!(with("de").sanitized().site_language.as_deref(), Some("de"));
    assert_eq!(with("DE-de").sanitized().site_language, None);
    assert_eq!(with("<b>").sanitized().site_language, None);
    let old = r#"{"fetchedAt":1,"website":"https://a.example/","pagesVisited":[]}"#;
    assert_eq!(
        serde_json::from_str::<CompanyResearch>(old)
            .unwrap()
            .site_language,
        None
    );
}
