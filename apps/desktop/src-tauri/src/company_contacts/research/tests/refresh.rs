//! Refresh, restore, sync, migration and warning-mapping behaviour of the research store.

use serde_json::json;
use tempfile::TempDir;

use super::*;
use crate::data_store::{DataStore, SyncSection};

fn with_fit(mut r: CompanyResearch) -> CompanyResearch {
    r.fit = Some(Fit {
        overlaps: vec!["Rust".into()],
        gaps: Vec::new(),
        angle: "Lead with Rust".into(),
        resume_id: "doc-1".into(),
    });
    r
}

#[test]
fn a_degraded_refresh_keeps_the_stored_brief_and_fit_but_takes_fresh_data() {
    let (_d, s) = open();
    let id = saved(&s, "Acme");
    s.put_research(id, &with_fit(research(1_000, "good")))
        .unwrap();

    // The refresh found news but the AI step failed: no brief, no fit.
    let mut degraded = research(2_000, "ignored");
    degraded.brief = None;
    degraded.news[0].title = "Fresh news".into();
    degraded.warnings = vec![ResearchWarning::new(ResearchWarningCode::BriefFailed)];
    let stored = s.put_research(id, &degraded).unwrap();

    assert_eq!(stored.brief.as_ref().unwrap().summary, "good");
    assert!(stored.fit.is_some());
    assert_eq!(
        (stored.fetched_at, stored.ai_fetched_at),
        (2_000, Some(1_000))
    );
    assert_eq!(stored.news[0].title, "Fresh news");
    assert_eq!(stored.warnings[0].code, ResearchWarningCode::BriefFailed);
    assert_eq!(s.research(id).unwrap(), Some(stored));

    // A second degraded run still reports when the kept brief was written.
    let mut again = research(3_000, "x");
    again.brief = None;
    let stored = s.put_research(id, &again).unwrap();
    assert_eq!(stored.ai_fetched_at, Some(1_000));
}

#[test]
fn a_successful_refresh_replaces_the_brief_and_marks_nothing_carried() {
    let (_d, s) = open();
    let id = saved(&s, "Acme");
    s.put_research(id, &with_fit(research(1_000, "old")))
        .unwrap();
    // New brief, but the fit step failed: only the fit is kept.
    let stored = s.put_research(id, &research(2_000, "new")).unwrap();
    assert_eq!(stored.brief.as_ref().unwrap().summary, "new");
    assert!(stored.fit.is_some());
    assert_eq!(stored.ai_fetched_at, Some(1_000));
    // Everything fresh: nothing carried.
    let stored = s
        .put_research(id, &with_fit(research(3_000, "newest")))
        .unwrap();
    assert_eq!(stored.ai_fetched_at, None);
}

#[test]
fn a_first_run_without_a_brief_stores_as_is() {
    let (_d, s) = open();
    let id = saved(&s, "Acme");
    let mut r = research(1, "x");
    r.brief = None;
    let stored = s.put_research(id, &r).unwrap();
    assert!(stored.brief.is_none() && stored.ai_fetched_at.is_none());
}

#[test]
fn bad_research_in_a_bundle_never_blocks_the_contacts_it_rides_with() {
    let (_d, src) = open();
    saved(&src, "Acme");
    for bad in [
        json!("not an object"),
        json!({ "fetchedAt": "yesterday" }),
        json!({ "fetchedAt": 1, "website": "https://a.example", "pagesVisited": 7 }),
    ] {
        let mut bundle = src.export();
        bundle[0]["research"] = bad;
        let (_d2, dst) = open();
        assert_eq!(dst.import(&bundle).unwrap(), 1, "restore keeps the company");
        let c = dst.list().unwrap();
        assert_eq!(c[0].contacts.len(), 1);
        assert_eq!(dst.research(c[0].company.id).unwrap(), None);
        // Sync receive of the same record behaves the same.
        let rec = src.sync_records().unwrap().remove(0);
        let mut payload = rec.payload.clone();
        payload["research"] = bundle[0]["research"].clone();
        let (_d3, recv) = open();
        recv.upsert_record(&rec.id, &payload).unwrap();
        assert_eq!(recv.list().unwrap()[0].contacts.len(), 1);
    }
}

#[test]
fn a_warning_code_from_a_newer_version_still_imports_and_is_not_shown() {
    let (_d, src) = open();
    saved(&src, "Acme");
    let mut bundle = src.export();
    bundle[0]["research"] = json!({
        "fetchedAt": 9, "website": "https://acme.example", "pagesVisited": [],
        "warnings": [{ "code": "someFutureCode" }, { "code": "pageFailed", "source": "acme.example/x" }]
    });
    let (_d2, dst) = open();
    dst.import(&bundle).unwrap();
    let id = dst.list().unwrap()[0].company.id;
    let got = dst.research(id).unwrap().unwrap();
    assert_eq!(got.fetched_at, 9);
    let codes: Vec<_> = got.warnings.iter().map(|w| w.code).collect();
    assert_eq!(codes, [ResearchWarningCode::PageFailed]);
}

#[test]
fn research_for_a_company_deleted_meanwhile_is_a_validation_error_not_a_stray_row() {
    let (_d, s) = open();
    let id = saved(&s, "Acme");
    s.delete_company(id).unwrap();
    let err = s.put_research(id, &research(1, "x")).unwrap_err();
    assert!(matches!(err, crate::error::AppError::Validation(_)));
    let rows: i64 = s
        .conn
        .lock()
        .query_row("SELECT count(*) FROM company_research", [], |r| r.get(0))
        .unwrap();
    assert_eq!(rows, 0);
}

#[test]
fn a_version_2_database_upgrades_to_3_with_its_data_intact() {
    let dir = TempDir::new().unwrap();
    {
        let mut conn = crate::db::open(&dir.path().join("company_contacts.db")).unwrap();
        crate::db::run_migrations(&mut conn, &CompanyContactStore::MIGRATIONS[..2]).unwrap();
        conn.execute(
            "INSERT INTO companies (id, name, website, created_at) VALUES (7, 'Acme', 'https://acme.example', 1)",
            [],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO contacts (company_id, name, source, created_at) VALUES (7, 'Ann', 'manual', 1)",
            [],
        )
        .unwrap();
        let v: i64 = conn
            .query_row("PRAGMA user_version", [], |r| r.get(0))
            .unwrap();
        assert_eq!(v, 2);
        let has: i64 = conn
            .query_row(
                "SELECT count(*) FROM sqlite_master WHERE name = 'company_research'",
                [],
                |r| r.get(0),
            )
            .unwrap();
        assert_eq!(has, 0, "the old schema has no research table");
    }
    let s = CompanyContactStore::open(dir.path()).unwrap();
    let list = s.list().unwrap();
    assert_eq!(
        (
            list[0].company.name.as_str(),
            list[0].contacts[0].name.as_str()
        ),
        ("Acme", "Ann")
    );
    let v: i64 = s
        .conn
        .lock()
        .query_row("PRAGMA user_version", [], |r| r.get(0))
        .unwrap();
    assert_eq!(v, 3);
    s.put_research(7, &research(5, "ok")).unwrap();
    assert_eq!(s.research(7).unwrap().unwrap().fetched_at, 5);
}

#[test]
fn fetch_warnings_map_rate_limits_and_failures() {
    use crate::company_contacts::lookup::FetchError;
    for status in [403, 429] {
        let w = ResearchWarning::fetch("GitHub", &FetchError::Status(status));
        assert_eq!(
            (w.code, w.source.as_deref(), w.detail),
            (ResearchWarningCode::RateLimited, Some("GitHub"), None)
        );
    }
    let w = ResearchWarning::fetch("GDELT", &FetchError::Status(500));
    assert_eq!(
        (w.code, w.detail.as_deref()),
        (ResearchWarningCode::SourceFailed, Some("HTTP 500"))
    );
    let w = ResearchWarning::fetch("GDELT", &FetchError::Other("timed out".into()));
    assert_eq!(
        (w.code, w.detail.as_deref()),
        (ResearchWarningCode::SourceFailed, Some("timed out"))
    );
}

#[test]
fn lookup_warnings_fold_into_research_warnings() {
    use crate::company_contacts::lookup::{LookupWarning, LookupWarningCode as L};
    use ResearchWarningCode as R;
    let table = [
        (L::TimeBudget, R::TimeBudget),
        (L::PortNotAllowed, R::PortNotAllowed),
        (L::RobotsDisallowed, R::RobotsDisallowed),
        (L::RobotsUnreadable, R::RobotsUnreadable),
        (L::PageFailed, R::PageFailed),
        (L::InvalidWebsite, R::InvalidWebsite),
        (L::SourceTimedOut, R::SourceTimedOut),
        (L::SourceFailed, R::SourceFailed),
        (L::RateLimited, R::RateLimited),
        (L::AmbiguousMatch, R::AmbiguousMatch),
        // Contact-only codes cannot happen here and fold into a failure.
        (L::KeyInvalid, R::SourceFailed),
        (L::NamesFailed, R::SourceFailed),
    ];
    for (from, to) in table {
        let w: ResearchWarning = LookupWarning::new(from).source("s").detail("d").into();
        assert_eq!(
            (w.code, w.source.as_deref(), w.detail.as_deref()),
            (to, Some("s"), Some("d"))
        );
    }
}

#[test]
fn links_are_stored_normalized_and_credentials_are_refused() {
    let mut r = research(1, "x");
    r.pages_visited = vec![
        "https://user:pw@acme.example/a".into(),
        "https://ACME.example/b c".into(),
        "javascript:alert(1)".into(),
    ];
    let r = r.sanitized();
    assert_eq!(r.pages_visited, ["https://acme.example/b%20c"]);
}

#[test]
fn a_fetch_timeout_is_source_timed_out() {
    use crate::company_contacts::lookup::FetchError;
    let w = ResearchWarning::fetch("GDELT", &FetchError::Timeout);
    assert_eq!(
        (w.code, w.source.as_deref(), w.detail),
        (ResearchWarningCode::SourceTimedOut, Some("GDELT"), None)
    );
}
