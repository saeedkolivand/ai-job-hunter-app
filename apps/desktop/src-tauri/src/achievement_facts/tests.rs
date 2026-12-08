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
    assert!(s.save(None, "A", "T", "\u{7}\t ").is_err());
    assert!(s.save(None, &"c".repeat(121), "T", "x").is_err());
    assert!(s.save(None, "A", &"t".repeat(121), "x").is_err());
    assert!(s.save(None, "A", "T", &"x".repeat(301)).is_err());
    assert!(s
        .save(None, &"c".repeat(120), &"t".repeat(120), &"x".repeat(300))
        .is_ok());
    // Multi-byte chars count as one each; empty title is allowed.
    let f = s.save(None, "Ünï", "", &"é".repeat(300)).unwrap();
    assert_eq!(f.title, "");
    // Control chars: whitespace ones become a space, others are dropped.
    let g = s.save(None, "A\u{0}cme", "T", "up\n40%\u{7}").unwrap();
    assert_eq!((g.company.as_str(), g.text.as_str()), ("Acme", "up 40%"));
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
    assert!(s.import(&serde_json::json!([{"id": 3}])).is_err());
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
