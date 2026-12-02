//! `SEARCH` and `ROLES` are trimmed REAL captures of `data.brreg.no`
//! (2026-12-02, Equinor ASA); the search used `forretningsadresse.postnummer`.
//! One deregistered `LEDE` row is added by hand.

use super::*;

const SEARCH: &str = r#"{"_embedded":{"enheter":[
{"organisasjonsnummer":"923609016","navn":"EQUINOR ASA","forretningsadresse":{"postnummer":"4035","poststed":"STAVANGER"}},
{"organisasjonsnummer":"959733600","navn":"EQUINOR PENSJON","forretningsadresse":{"postnummer":"4035","poststed":"STAVANGER"}},
{"organisasjonsnummer":"985418624","navn":"EQUINOR TEATERFORENING","forretningsadresse":{"postnummer":"4035","poststed":"STAVANGER"}}]}}"#;

const ROLES: &str = r#"{"rollegrupper":[
{"roller":[{"avregistrert":false,"person":{"erDoed":false,"navn":{"etternavn":"Opedal","fornavn":"Anders"}},"type":{"beskrivelse":"Daglig leder","kode":"DAGL"}}],"type":{"kode":"DAGL"}},
{"roller":[
 {"avregistrert":false,"person":{"erDoed":false,"navn":{"etternavn":"Roth","fornavn":"Jarle Kjell"}},"type":{"beskrivelse":"Styrets leder","kode":"LEDE"}},
 {"avregistrert":true,"person":{"erDoed":false,"navn":{"etternavn":"Ruyter","fornavn":"Finn Bjørn"}},"type":{"beskrivelse":"Styremedlem","kode":"MEDL"}},
 {"avregistrert":true,"person":{"erDoed":false,"navn":{"etternavn":"Gone","fornavn":"Ex"}},"type":{"kode":"LEDE"}}],"type":{"kode":"STYR"}},
{"roller":[{"avregistrert":false,"enhet":{"navn":["ERNST & YOUNG AS"]},"type":{"beskrivelse":"Revisor","kode":"REVI"}}],"type":{"kode":"REVI"}}]}"#;

fn search(name: &str, postcode: Option<&str>) -> Option<String> {
    pick(
        serde_json::from_str(SEARCH).unwrap(),
        name,
        &Place::parse(Some("NO"), postcode, None),
    )
}

#[test]
fn picks_the_one_unit_with_equal_name_and_postcode() {
    assert_eq!(
        search("Equinor ASA", Some("4035")).as_deref(),
        Some("923609016")
    );
    assert_eq!(
        search("EQUINOR", Some("4035")).as_deref(),
        Some("923609016")
    );
    assert_eq!(
        search("Equinor", None),
        None,
        "a name alone is not a confirmed match"
    );
}

#[test]
fn rejects_other_names_and_other_postcodes() {
    assert_eq!(search("Equinor Energy", Some("4035")), None);
    assert_eq!(search("Equinor ASA", Some("0150")), None);
}

#[test]
fn maps_current_role_holders_with_readable_roles() {
    let people = people(serde_json::from_str(ROLES).unwrap(), "923609016");
    let got: Vec<_> = people
        .iter()
        .map(|c| (c.name.as_deref().unwrap(), c.role.as_deref().unwrap()))
        .collect();
    assert_eq!(
        got,
        [
            ("Anders Opedal", "Managing director (daglig leder)"),
            ("Jarle Kjell Roth", "Chair of the board (styreleder)"),
        ],
        "board members, auditors and deregistered holders are skipped"
    );
    assert_eq!(people[0].source, ContactSource::Registry);
    assert_eq!(
        people[0].source_url,
        "https://virksomhet.brreg.no/nb/oppslag/enheter/923609016"
    );
}
