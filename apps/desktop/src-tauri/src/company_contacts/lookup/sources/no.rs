//! Norway: Enhetsregisteret (Brønnøysund, open, no key). The unit whose name
//! and postcode/city match, then its role holders (managing director, chair).

use serde::Deserialize;

use super::{ambiguous, failure, fetch_json, get, names_match, person, Found, Place};
use crate::company_contacts::lookup::extract::ContactSource;
use crate::company_contacts::lookup::LookupContact;

const SEARCH: &str = "https://data.brreg.no/enhetsregisteret/api/enheter";

#[derive(Deserialize)]
struct Search {
    #[serde(rename = "_embedded")]
    embedded: Option<Embedded>,
}

#[derive(Deserialize)]
struct Embedded {
    #[serde(default)]
    enheter: Vec<Unit>,
}

#[derive(Deserialize)]
struct Unit {
    organisasjonsnummer: Option<String>,
    navn: Option<String>,
    forretningsadresse: Option<Address>,
    postadresse: Option<Address>,
}

#[derive(Deserialize)]
struct Address {
    postnummer: Option<String>,
    poststed: Option<String>,
}

#[derive(Deserialize)]
struct Roles {
    #[serde(default)]
    rollegrupper: Vec<Group>,
}

#[derive(Deserialize)]
struct Group {
    #[serde(default)]
    roller: Vec<Role>,
}

#[derive(Deserialize)]
struct Role {
    #[serde(default)]
    avregistrert: bool,
    #[serde(default)]
    fratraadt: bool,
    person: Option<Person>,
    #[serde(rename = "type")]
    kind: Option<RoleType>,
}

#[derive(Deserialize)]
struct Person {
    #[serde(default, rename = "erDoed")]
    er_doed: bool,
    navn: Option<PersonName>,
}

#[derive(Deserialize)]
struct PersonName {
    fornavn: Option<String>,
    mellomnavn: Option<String>,
    etternavn: Option<String>,
}

#[derive(Deserialize)]
struct RoleType {
    kode: Option<String>,
}

fn role_label(code: &str) -> Option<&'static str> {
    match code {
        "DAGL" => Some("Managing director (daglig leder)"),
        "LEDE" => Some("Chair of the board (styreleder)"),
        "NEST" => Some("Deputy chair (nestleder)"),
        "INNH" => Some("Proprietor (innehaver)"),
        _ => None,
    }
}

/// The orgnr of the single unit matching `name` and `place`.
fn pick(search: Search, name: &str, place: &Place) -> Option<String> {
    let units = search.embedded?.enheter;
    let hits: Vec<&Unit> = units
        .iter()
        .filter(|u| u.navn.as_deref().is_some_and(|n| names_match(n, name)))
        .filter(|u| {
            [&u.forretningsadresse, &u.postadresse]
                .into_iter()
                .flatten()
                .any(|a| place.matches(a.postnummer.as_deref(), a.poststed.as_deref()))
        })
        .collect();
    let [u] = hits.as_slice() else { return None };
    u.organisasjonsnummer
        .clone()
        .filter(|o| !o.is_empty() && o.chars().all(|c| c.is_ascii_digit()))
}

fn people(roles: Roles, orgnr: &str) -> Vec<LookupContact> {
    let url = format!("https://virksomhet.brreg.no/nb/oppslag/enheter/{orgnr}");
    roles
        .rollegrupper
        .into_iter()
        .flat_map(|g| g.roller)
        .filter(|r| !r.avregistrert && !r.fratraadt)
        .filter_map(|r| {
            let label = role_label(r.kind?.kode?.as_str())?;
            let p = r.person.filter(|p| !p.er_doed)?;
            let n = p.navn?;
            let full = [n.fornavn, n.mellomnavn, n.etternavn]
                .into_iter()
                .flatten()
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty())
                .collect::<Vec<_>>()
                .join(" ");
            (!full.is_empty()).then(|| {
                person(
                    full,
                    Some(label.into()),
                    ContactSource::Registry,
                    url.clone(),
                )
            })
        })
        .collect()
}

pub(super) async fn lookup(name: &str, place: &Place) -> Found {
    let mut query = vec![("navn", name), ("size", "5")];
    if let Some(p) = place.postcode.as_deref() {
        query.push(("forretningsadresse.postnummer", p));
    }
    let search = match fetch_json::<Search>(get(SEARCH).query(&query)).await {
        Ok(s) => s,
        Err(e) => return Found::warn(failure("Norwegian register", &e)),
    };
    let Some(orgnr) = pick(search, name, place) else {
        return Found::warn(ambiguous("Norwegian register"));
    };
    match fetch_json::<Roles>(get(&format!("{SEARCH}/{orgnr}/roller"))).await {
        Ok(roles) => Found {
            contacts: people(roles, &orgnr),
            warnings: Vec::new(),
        },
        Err(e) => Found::warn(failure("Norwegian register", &e)),
    }
}

#[cfg(test)]
mod tests;
