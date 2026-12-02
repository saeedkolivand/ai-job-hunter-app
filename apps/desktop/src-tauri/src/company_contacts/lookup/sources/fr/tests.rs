//! `UBISOFT` is a trimmed REAL capture of `recherche-entreprises.api.gouv.fr`
//! (2026-12-02): natural-person directors, plus two auditing companies. Two
//! extra person rows (a hyphenated name and an auditor) are added by hand.

use super::*;

const UBISOFT: &str = r#"{"results":[{"siren":"335186094","nom_complet":"UBISOFT ENTERTAINMENT","nom_raison_sociale":"UBISOFT ENTERTAINMENT","siege":{"code_postal":"56910","libelle_commune":"CARENTOIR"},"dirigeants":[
{"nom":"GUILLEMOT","prenoms":"YVES MARIE REMI","qualite":"Président du conseil d’administration","type_dirigeant":"personne physique"},
{"nom":"LEMAIRE (LEMAIRE)","prenoms":"AXELLE","qualite":"Administrateur","type_dirigeant":"personne physique"},
{"nom":"X","prenoms":"JEAN-PIERRE","qualite":"Commissaire aux comptes suppléant","type_dirigeant":"personne physique"},
{"siren":"344366315","denomination":"ERNST & YOUNG AUDIT SAS","qualite":"Commissaire aux comptes titulaire","type_dirigeant":"personne morale"},
{"siren":"784824153","denomination":"FORVIS MAZARS SA","qualite":"Président","type_dirigeant":"personne morale"}]}]}"#;

fn place(postcode: Option<&str>, city: Option<&str>) -> Place {
    Place::parse(Some("FR"), postcode, city)
}

fn run(name: &str, place: &Place) -> Found {
    map(serde_json::from_str(UBISOFT).unwrap(), name, place)
}

#[test]
fn maps_natural_person_directors_only() {
    let f = run("Ubisoft Entertainment SA", &place(Some("56910"), None));
    let names: Vec<_> = f
        .contacts
        .iter()
        .map(|c| c.name.as_deref().unwrap())
        .collect();
    assert_eq!(names, ["Yves Marie Remi Guillemot", "Axelle Lemaire"]);
    let c = &f.contacts[0];
    assert_eq!(
        c.role.as_deref(),
        Some("Président du conseil d’administration")
    );
    assert_eq!(c.source, ContactSource::Registry);
    assert_eq!(c.email, None);
    assert_eq!(
        c.source_url,
        "https://annuaire-entreprises.data.gouv.fr/entreprise/335186094"
    );
    assert!(f.warnings.is_empty());
}

#[test]
fn city_alone_is_enough_but_a_contradicting_place_is_not() {
    let by_city = run("Ubisoft Entertainment", &place(None, Some("carentoir")));
    assert_eq!(by_city.contacts.len(), 2);
    let f = run(
        "Ubisoft Entertainment",
        &place(Some("75008"), Some("Paris")),
    );
    assert!(f.contacts.is_empty());
    assert_eq!(f.warnings, [ambiguous("French register")]);
}

#[test]
fn a_different_name_is_not_a_match() {
    let f = run("Ubisoft Montreal", &place(Some("56910"), None));
    assert!(f.contacts.is_empty());
    assert_eq!(f.warnings, [ambiguous("French register")]);
}

#[test]
fn two_matching_companies_are_ambiguous() {
    let one: serde_json::Value = serde_json::from_str(UBISOFT).unwrap();
    let doubled = serde_json::json!({"results": [one["results"][0], one["results"][0]]});
    let f = map(
        serde_json::from_value(doubled).unwrap(),
        "Ubisoft Entertainment",
        &Place::default(),
    );
    assert!(f.contacts.is_empty());
    assert_eq!(f.warnings, [ambiguous("French register")]);
}

#[test]
fn title_case_handles_hyphens_and_accents() {
    assert_eq!(title("JEAN-PIERRE ÉLIE DUPONT"), "Jean-Pierre Élie Dupont");
}
