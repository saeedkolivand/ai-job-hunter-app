use super::*;
use tempfile::TempDir;

fn store() -> (TempDir, AchievementFactStore) {
    let dir = TempDir::new().unwrap();
    let s = AchievementFactStore::open(dir.path()).unwrap();
    (dir, s)
}

fn fact(company: &str) -> AchievementFact {
    AchievementFact {
        id: format!("id-{company}"),
        company: company.into(),
        title: "Engineer".into(),
        text: "Cut load time 40%".into(),
        created_at: 1,
        updated_at: 1,
    }
}

#[test]
fn save_inserts_then_updates_in_place() {
    let (_d, s) = store();
    let a = s
        .save(None, "  Acme\n", "Lead", "Cut load time 40%")
        .unwrap();
    assert_eq!(a.company, "Acme");
    let b = s.save(Some(&a.id), "Acme", "Lead", "Cut cost 20%").unwrap();
    assert_eq!(
        (b.id.as_str(), b.text.as_str()),
        (a.id.as_str(), "Cut cost 20%")
    );
    assert_eq!(b.created_at, a.created_at);
    assert_eq!(s.list().unwrap().len(), 1);
}

#[test]
fn save_unknown_id_is_a_validation_error() {
    let (_d, s) = store();
    let err = s.save(Some("nope"), "Acme", "", "x 1").unwrap_err();
    assert_eq!(err.code(), "VALIDATION");
    assert!(s.list().unwrap().is_empty());
}

#[test]
fn caps_and_required_fields_are_enforced_after_cleaning() {
    let (_d, s) = store();
    assert!(s.save(None, "   ", "T", "x").is_err());
    assert!(s.save(None, "A", "T", "x").is_err(), "one-char company");
    assert!(s.save(None, "EY", "T", "x").is_ok());
    assert!(
        s.save(None, &"c".repeat(100_000), "T", "x").is_err(),
        "oversized raw input"
    );
    assert!(s.save(None, "Ab", "T", "\u{7}\t ").is_err());
    assert!(s.save(None, &"c".repeat(121), "T", "x").is_err());
    assert!(s.save(None, "Ab", &"t".repeat(121), "x").is_err());
    assert!(s.save(None, "Ab", "T", &"x".repeat(301)).is_err());
    assert!(s
        .save(None, &"c".repeat(120), &"t".repeat(120), &"x".repeat(300))
        .is_ok());
    // Multi-byte chars count as one each; empty title is allowed.
    let f = s.save(None, "Ünï", "", &"é".repeat(300)).unwrap();
    assert_eq!(f.title, "");
    // Every control char becomes a space; edges are trimmed.
    let g = s.save(None, "A\u{0}cme", "T", "up\n40%\u{7}").unwrap();
    assert_eq!((g.company.as_str(), g.text.as_str()), ("A cme", "up 40%"));
}

#[test]
fn store_is_capped_at_max_facts_but_updates_still_work() {
    let (_d, s) = store();
    let mut last = None;
    for i in 0..MAX_FACTS {
        last = Some(s.save(None, &format!("Co{i}"), "T", "x 1").unwrap());
    }
    let err = s.save(None, "Over", "T", "x 1").unwrap_err();
    assert_eq!(err.code(), "VALIDATION");
    assert_eq!(s.list().unwrap().len(), MAX_FACTS);
    assert!(s.save(Some(&last.unwrap().id), "Co", "T", "y 2").is_ok());
}

#[test]
fn list_sorts_by_company_title_then_created() {
    let (_d, s) = store();
    s.save(None, "beta", "B", "x 1").unwrap();
    s.save(None, "Acme", "Z", "x 1").unwrap();
    s.save(None, "Acme", "A", "x 1").unwrap();
    let order: Vec<_> = s
        .list()
        .unwrap()
        .into_iter()
        .map(|f| (f.company, f.title))
        .collect();
    assert_eq!(
        order,
        [("Acme", "A"), ("Acme", "Z"), ("beta", "B")].map(|(c, t)| (c.to_string(), t.to_string()))
    );
}

#[test]
fn remove_deletes_and_tolerates_absent_ids() {
    let (_d, s) = store();
    let a = s.save(None, "Acme", "", "x 1").unwrap();
    s.remove("missing").unwrap();
    s.remove(&a.id).unwrap();
    assert!(s.list().unwrap().is_empty());
}

#[test]
fn filter_matches_company_case_insensitively_across_unicode() {
    let facts = vec![fact("ACME"), fact("Über Corp"), fact("Other")];
    let out = filter_for_resume(facts, "Worked at acme and at ÜBER corp.");
    let names: Vec<_> = out.iter().map(|f| f.company.as_str()).collect();
    assert_eq!(names, ["ACME", "Über Corp"]);
}

#[test]
fn filter_caps_at_forty_and_keeps_order() {
    let facts: Vec<_> = (0..60).map(|i| fact(&format!("co{i:02}x"))).collect();
    let text = (0..60)
        .map(|i| format!("co{i:02}x"))
        .collect::<Vec<_>>()
        .join(" ");
    let out = filter_for_resume(facts, &text);
    assert_eq!(out.len(), MAX_FACTS_PER_RESUME);
    assert_eq!(out[0].company, "co00x");
    assert_eq!(out[39].company, "co39x");
}

#[test]
fn facts_for_resume_reads_the_store() {
    let (_d, s) = store();
    s.save(None, "Acme", "Lead", "x 1").unwrap();
    s.save(None, "Zed", "Lead", "x 1").unwrap();
    assert_eq!(s.facts_for_resume("I was at acme").len(), 1);
    assert!(s.facts_for_resume("nothing").is_empty());
}

#[test]
fn export_import_round_trips_and_replaces() {
    let (_d, src) = store();
    src.save(None, "Acme", "Lead", "x 1").unwrap();
    let (_d2, dst) = store();
    dst.save(None, "Old", "", "y 2").unwrap();
    assert_eq!(dst.import(&src.export()).unwrap(), 1);
    assert_eq!(dst.list().unwrap(), src.list().unwrap());
}

#[test]
fn import_skips_bad_rows_and_rejects_non_arrays_without_clearing() {
    let (_d, s) = store();
    s.save(None, "Keep", "", "x 1").unwrap();
    assert!(s.import(&serde_json::json!({"a": 1})).is_err());
    assert_eq!(s.list().unwrap().len(), 1);

    let rows = serde_json::json!([
        {"id": "a", "company": "Good", "title": "", "text": "ok 1", "createdAt": 1, "updatedAt": 1},
        {"id": "b", "company": "", "title": "", "text": "no company", "createdAt": 1, "updatedAt": 1},
        {"id": "c", "company": "Long", "title": "", "text": "x".repeat(301), "createdAt": 1, "updatedAt": 1},
    ]);
    assert_eq!(s.import(&rows).unwrap(), 1);
    assert_eq!(s.list().unwrap()[0].company, "Good");
}

#[test]
fn clear_all_empties_the_store() {
    let (_d, s) = store();
    s.save(None, "Acme", "", "x 1").unwrap();
    s.clear_all().unwrap();
    assert!(s.list().unwrap().is_empty());
}

fn cleaned(raw: &str) -> String {
    let (_d, s) = store();
    s.save(None, "Acme", "T", raw).unwrap().text
}

#[test]
fn clean_replaces_controls_and_whitespace_with_one_space_never_fusing() {
    assert_eq!(cleaned("a\u{1}b"), "a b");
    assert_eq!(cleaned("a\u{2028}b\u{2029}c"), "a b c");
    assert_eq!(cleaned("a\u{A0}b\u{3000}c"), "a b c");
    assert_eq!(cleaned("  a \t\n\r  b  "), "a b");
    // A split closing tag must not fuse into a live one.
    assert_eq!(cleaned("</fa\u{1}ct>"), "</fa ct>");
}

#[test]
fn clean_drops_format_characters() {
    assert_eq!(cleaned("a\u{202E}b\u{2066}c\u{2069}d"), "abcd"); // bidi
    assert_eq!(cleaned("a\u{200B}b\u{200D}c\u{2060}d"), "abcd"); // zero-width
    assert_eq!(cleaned("\u{FEFF}up 40%"), "up 40%"); // BOM
    assert_eq!(cleaned("a\u{E0041}\u{E007F}b"), "ab"); // tag block
}

#[test]
fn company_filter_uses_word_boundaries_and_a_two_char_minimum() {
    let f = |c: &str| vec![fact(c)];
    assert!(
        filter_for_resume(f("A"), "A a A").is_empty(),
        "one char never matches"
    );
    assert!(filter_for_resume(f("SAP"), "worked with sapphire").is_empty());
    assert_eq!(filter_for_resume(f("SAP"), "Engineer at SAP.").len(), 1);
    assert_eq!(filter_for_resume(f("SAP"), "sap, then more").len(), 1);
    assert_eq!(filter_for_resume(f("EY"), "EY").len(), 1);
    assert!(filter_for_resume(f("HP"), "ahp").is_empty());
    assert!(
        filter_for_resume(f("HP"), "hp2").is_empty(),
        "digit is a word char"
    );
    // A later whole-word occurrence still counts after an embedded one.
    assert_eq!(filter_for_resume(f("SAP"), "sapphire then SAP").len(), 1);
    // German umlauts: `ü` is a letter, so there is no boundary inside a word.
    assert!(filter_for_resume(f("Bau"), "Bauüber").is_empty());
    assert!(filter_for_resume(f("Über"), "Überall").is_empty());
    assert_eq!(filter_for_resume(f("Über"), "bei ÜBER, Köln").len(), 1);
    assert_eq!(
        filter_for_resume(f("Müller GmbH"), "Müller GmbH (2019)").len(),
        1
    );
}

#[test]
fn import_validates_ids_dedupes_and_cleans_like_save() {
    let (_d, s) = store();
    let row = |id: &str, company: &str, text: &str| {
        serde_json::json!({"id": id, "company": company, "title": " T\u{202E}", "text": text,
                           "createdAt": 1, "updatedAt": 1})
    };
    let rows = serde_json::json!([
        row("ok_1-A", "Acme", "up\n40%"),
        row("ok_1-A", "Dup", "second with the same id"),
        row("", "NoId", "x"),
        row("bad id", "Space", "x"),
        row("é", "Uni", "x"),
        row(&"i".repeat(65), "Long", "x"),
        row(&"i".repeat(64), "Max", "x"),
        row("short", "A", "company too short"),
        serde_json::json!({"id": 5}),
    ]);
    assert_eq!(
        s.import(&rows).unwrap(),
        2,
        "one bad row never skips the section"
    );
    let facts = s.list().unwrap();
    let acme = facts.iter().find(|f| f.id == "ok_1-A").unwrap();
    assert_eq!(
        (
            acme.company.as_str(),
            acme.title.as_str(),
            acme.text.as_str()
        ),
        ("Acme", "T", "up 40%")
    );
}

#[test]
fn a_rejected_row_does_not_reserve_its_id_for_a_later_valid_row() {
    let (_d, s) = store();
    let row = |company: &str| {
        serde_json::json!({"id": "same", "company": company, "title": "", "text": "x",
                           "createdAt": 1, "updatedAt": 1})
    };
    assert_eq!(
        s.import(&serde_json::json!([row("A"), row("Good")]))
            .unwrap(),
        1
    );
    assert_eq!(s.list().unwrap()[0].company, "Good");
}

#[test]
fn generated_ids_pass_the_import_id_check() {
    let (_d, s) = store();
    let f = s.save(None, "Acme", "", "x 1").unwrap();
    assert!(valid_id(&f.id), "{}", f.id);
    assert_eq!(s.import(&s.export()).unwrap(), 1);
}

#[test]
fn try_export_reports_a_failed_read_instead_of_an_empty_list() {
    let (_d, s) = store();
    s.save(None, "Acme", "", "x 1").unwrap();
    assert_eq!(s.try_export().unwrap().as_array().unwrap().len(), 1);
    s.conn
        .lock()
        .execute("DROP TABLE achievement_facts", [])
        .unwrap();
    assert!(s.try_export().is_err());
}

#[test]
fn import_of_only_invalid_rows_errors_and_keeps_the_store_but_empty_array_clears() {
    let (_d, s) = store();
    s.save(None, "Keep", "", "x 1").unwrap();
    let bad = serde_json::json!([{"id": 3}, {"id": "bad id", "company": "Acme", "title": "",
        "text": "x", "createdAt": 1, "updatedAt": 1}]);
    assert_eq!(s.import(&bad).unwrap_err().code(), "VALIDATION");
    assert_eq!(s.list().unwrap().len(), 1);
    assert_eq!(s.import(&serde_json::json!([])).unwrap(), 0);
    assert!(s.list().unwrap().is_empty());
}
