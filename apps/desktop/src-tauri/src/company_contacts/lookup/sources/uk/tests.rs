//! HAND-WRITTEN to the documented shape of the Companies House API
//! (`/search/companies`, `/company/{n}/officers`); NOT captured, because the
//! API needs a key.

use super::*;

const SEARCH: &str = r#"{"items":[
{"title":"ACME WIDGETS LIMITED","company_number":"01234567","address":{"postal_code":"EC1A 1BB","locality":"London"}},
{"title":"ACME WIDGETS HOLDINGS LIMITED","company_number":"07654321","address":{"postal_code":"EC1A 1BB"}}]}"#;

const OFFICERS: &str = r#"{"items":[
{"name":"SMITH, John Andrew","officer_role":"director"},
{"name":"DOE, Jane","officer_role":"secretary"},
{"name":"OLD, Tim","officer_role":"director","resigned_on":"2020-01-01"},
{"name":"AUDIT LLP","officer_role":"corporate-director"},
{"name":"BLOGGS, Joe","officer_role":"llp-member"}]}"#;

fn pick_for(name: &str, postcode: Option<&str>) -> Option<String> {
    pick(
        serde_json::from_str(SEARCH).unwrap(),
        name,
        &Place::parse(Some("GB"), postcode, None),
    )
}

#[test]
fn matches_on_name_and_postcode_ignoring_spacing_and_case() {
    assert_eq!(
        pick_for("Acme Widgets Ltd", Some("ec1a1bb")).as_deref(),
        Some("01234567")
    );
    assert_eq!(pick_for("Acme Widgets Ltd", Some("SW1A 1AA")), None);
    assert_eq!(pick_for("Acme", Some("EC1A 1BB")), None);
}

#[test]
fn keeps_active_directors_and_secretaries_reordered() {
    let got = people(serde_json::from_str(OFFICERS).unwrap(), "01234567");
    let got: Vec<_> = got
        .iter()
        .map(|c| (c.name.as_deref().unwrap(), c.role.as_deref().unwrap()))
        .collect();
    assert_eq!(
        got,
        [("John Andrew Smith", "Director"), ("Jane Doe", "Secretary")]
    );
}

#[test]
fn reorder_handles_missing_comma() {
    assert_eq!(reorder("SMITH, John"), "John Smith");
    assert_eq!(reorder("Madonna"), "Madonna");
}

#[test]
fn key_and_rate_limit_statuses_have_their_own_warnings() {
    assert_eq!(
        status_warning(&FetchError::Status(401)),
        LookupWarning::new(W::KeyInvalid).source("Companies House")
    );
    assert_eq!(
        status_warning(&FetchError::Status(429)),
        LookupWarning::new(W::RateLimited).source("Companies House")
    );
    assert_eq!(
        status_warning(&FetchError::Status(302)).detail.as_deref(),
        Some("HTTP 302")
    );
}

#[test]
fn a_page_full_of_resigned_officers_warns_instead_of_reporting_none() {
    let page = r#"{"total_results":150,"items":[{"name":"OLD, Tim","officer_role":"director","resigned_on":"2020-01-01"}]}"#;
    let found = officers_found(serde_json::from_str(page).unwrap(), "01234567");
    assert!(found.contacts.is_empty());
    assert_eq!(
        found.warnings,
        [LookupWarning::new(W::OfficersIncomplete).source("Companies House")]
    );
    let complete = officers_found(serde_json::from_str(OFFICERS).unwrap(), "01234567");
    assert!(complete.warnings.is_empty() && complete.contacts.len() == 2);
}
