use super::*;

#[test]
fn names_are_trimmed_and_bounded() {
    assert_eq!(clean_name("  Acme ").unwrap(), "Acme");
    assert!(matches!(clean_name("  "), Err(AppError::Validation(_))));
    let long = "x".repeat(MAX_NAME_CHARS + 1);
    assert!(matches!(clean_name(&long), Err(AppError::Validation(_))));
    assert!(clean_name(&"x".repeat(MAX_NAME_CHARS)).is_ok());
}

#[test]
fn the_overview_wire_shape_omits_absent_options() {
    let o = CompanyOverview {
        key: "acme".into(),
        display_name: "Acme".into(),
        saved_company_id: None,
        website: None,
        applications: Vec::new(),
        postings: Vec::new(),
        outreach: Vec::new(),
        watched: Vec::new(),
    };
    let v = serde_json::to_value(o).unwrap();
    assert!(v.get("savedCompanyId").is_none() && v.get("website").is_none());
    assert_eq!(v["displayName"], "Acme");
}

#[test]
fn a_hyphenated_slug_without_a_display_name_is_found() {
    let dir = tempfile::TempDir::new().unwrap();
    let store = DiscoveredCompanyStore::open(dir.path()).unwrap();
    store
        .upsert_batch(&[("lever".into(), "acme-tools".into(), None, "scrape".into())])
        .unwrap();
    let found = discovered_in(&store, &["acme tools".to_string()]);
    assert_eq!(found.len(), 1);
    assert_eq!(found[0].slug, "acme-tools");
}
