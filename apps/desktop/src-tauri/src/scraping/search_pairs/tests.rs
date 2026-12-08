use super::*;

fn template() -> BoardSearchInput {
    BoardSearchInput {
        query: String::new(),
        location: None,
        amount: 25,
        pages: 10,
        provider_amount: Some(25),
        date_filter: None,
        job_type: None,
        work_types: None,
        experience_level: None,
        easy_apply: None,
        actively_hiring: None,
        verified: None,
        sort_by: None,
        country_code: None,
        latitude: Some(52.5),
        longitude: Some(13.4),
        radius_km: Some(30),
        companies: Vec::new(),
    }
}

fn loc(location: &str, cc: Option<&str>) -> SearchLocation {
    SearchLocation {
        location: location.into(),
        country_code: cc.map(Into::into),
    }
}

fn qs(n: usize) -> Vec<String> {
    (0..n).map(|i| format!("q{i}")).collect()
}

fn ls(n: usize) -> Vec<SearchLocation> {
    (0..n).map(|i| loc(&format!("city{i}"), None)).collect()
}

// ── caps (mirrors the Zod schemas) ───────────────────────────────────────────

#[test]
fn the_documented_caps_are_accepted_at_the_edge() {
    assert!(check_caps(&qs(5), &ls(2)).is_ok(), "10 pairs");
    assert!(check_caps(&qs(3), &ls(4)).is_ok(), "exactly 12 pairs");
    assert!(check_caps(&qs(5), &[]).is_ok(), "no location counts as one");
}

#[test]
fn no_query_is_rejected() {
    assert!(matches!(check_caps(&[], &[]), Err(AppError::Validation(_))));
}

#[test]
fn too_many_queries_locations_or_pairs_are_rejected() {
    assert!(matches!(
        check_caps(&qs(6), &[]),
        Err(AppError::Validation(_))
    ));
    assert!(matches!(
        check_caps(&qs(1), &ls(6)),
        Err(AppError::Validation(_))
    ));
    // Each list is within its own cap; the grid is not.
    assert!(
        matches!(check_caps(&qs(5), &ls(3)), Err(AppError::Validation(_))),
        "15 pairs"
    );
    assert!(
        matches!(check_caps(&qs(4), &ls(4)), Err(AppError::Validation(_))),
        "16 pairs"
    );
}

#[test]
fn expand_refuses_an_over_cap_search() {
    assert!(expand(&template(), &qs(5), &ls(3)).is_err());
}

#[test]
fn the_rust_caps_are_the_generated_zod_ones() {
    assert_eq!(
        (MAX_SEARCH_QUERIES, MAX_SEARCH_LOCATIONS, MAX_SEARCH_PAIRS),
        (5, 5, 12)
    );
}

// ── expansion ────────────────────────────────────────────────────────────────

#[test]
fn pairs_are_query_major_and_each_carries_its_own_place() {
    let pairs = expand(
        &template(),
        &["rust".into(), "go".into()],
        &[loc("Berlin", Some("de")), loc("Paris", Some("fr"))],
    )
    .unwrap();
    let got: Vec<_> = pairs
        .iter()
        .map(|p| {
            (
                p.query.as_str(),
                p.location.as_deref(),
                p.country_code.as_deref(),
            )
        })
        .collect();
    assert_eq!(
        got,
        [
            ("rust", Some("Berlin"), Some("de")),
            ("rust", Some("Paris"), Some("fr")),
            ("go", Some("Berlin"), Some("de")),
            ("go", Some("Paris"), Some("fr")),
        ]
    );
}

#[test]
fn a_single_pair_leaves_the_template_untouched_but_for_the_query() {
    let mut t = template();
    t.location = Some("typed".into());
    t.country_code = Some("de".into());
    let pairs = expand(&t, &["rust".into()], &[]).unwrap();
    assert_eq!(pairs.len(), 1);
    let p = &pairs[0];
    assert_eq!(p.query, "rust");
    // No `locations`: the template's own location/country/geo ride through as before.
    assert_eq!(p.location.as_deref(), Some("typed"));
    assert_eq!(p.country_code.as_deref(), Some("de"));
    assert_eq!(
        (p.latitude, p.longitude, p.radius_km),
        (Some(52.5), Some(13.4), Some(30))
    );
    assert_eq!(p.provider_amount, Some(25));
}

#[test]
fn lat_long_belong_to_one_place_and_are_dropped_for_several() {
    let one = expand(&template(), &["rust".into()], &[loc("Berlin", None)]).unwrap();
    assert_eq!(
        (one[0].latitude, one[0].longitude),
        (Some(52.5), Some(13.4))
    );

    let many = expand(
        &template(),
        &["rust".into()],
        &[loc("Berlin", None), loc("Munich", None)],
    )
    .unwrap();
    for p in &many {
        assert_eq!(
            (p.latitude, p.longitude),
            (None, None),
            "Berlin's pin must not steer Munich"
        );
        assert_eq!(p.radius_km, Some(30), "a distance applies to each place");
    }
}

#[test]
fn a_metered_provider_amount_is_spent_on_the_first_pair_only() {
    let pairs = expand(&template(), &qs(3), &ls(2)).unwrap();
    assert_eq!(pairs.len(), 6);
    assert_eq!(pairs[0].provider_amount, Some(25));
    assert!(pairs[1..].iter().all(|p| p.provider_amount.is_none()));
    // The item cap is per search and stays on every pair.
    assert!(pairs.iter().all(|p| p.amount == 25));
}

#[test]
fn autopilot_style_no_spend_target_stays_none_on_every_pair() {
    let mut t = template();
    t.provider_amount = None;
    assert!(expand(&t, &qs(2), &ls(2))
        .unwrap()
        .iter()
        .all(|p| p.provider_amount.is_none()));
}

#[test]
fn a_bare_legacy_country_expands_to_no_location_with_the_country_kept() {
    // Same input a pre-multi-search `{query, countryCode}` autopilot built.
    let locations = legacy_locations(None, Some("de".into()));
    let pairs = expand(&template(), &["rust".into()], &locations).unwrap();
    assert_eq!(pairs[0].location, None);
    assert_eq!(pairs[0].country_code.as_deref(), Some("de"));
}

/// Compatibility with the pre-pair key construction (`location` was `Some(text)` for any
/// typed value, `None` only when absent): an explicit empty location keeps `Some("")`,
/// the bare-country legacy pair keeps `None`.
#[test]
fn legacy_empty_and_bare_country_locations_keep_their_old_location_value() {
    let go = |l: Option<&str>, cc: Option<&str>| {
        let locs = legacy_locations(l.map(Into::into), cc.map(Into::into));
        expand(&template(), &["rust".into()], &locs)
            .unwrap()
            .remove(0)
    };
    assert_eq!(go(Some(""), None).location.as_deref(), Some(""));
    assert_eq!(go(None, Some("de")).location, None);
    assert_eq!(go(None, Some("de")).country_code.as_deref(), Some("de"));
    assert_eq!(
        go(Some("Berlin"), Some("de")).location.as_deref(),
        Some("Berlin")
    );
}

// ── legacy single fields ─────────────────────────────────────────────────────

#[test]
fn legacy_location_and_country_become_one_location() {
    assert_eq!(
        legacy_locations(Some("Berlin".into()), Some("de".into())),
        vec![loc("Berlin", Some("de"))]
    );
    assert_eq!(
        legacy_locations(Some("Berlin".into()), None),
        vec![loc("Berlin", None)]
    );
    // A bare country is kept as a location-less pair, not dropped.
    assert_eq!(
        legacy_locations(None, Some("de".into())),
        vec![loc("", Some("de"))]
    );
    assert!(legacy_locations(None, None).is_empty());
}
