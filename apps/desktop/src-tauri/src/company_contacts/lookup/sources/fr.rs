//! France: API Recherche d'entreprises (open, no key). Physical-person
//! `dirigeants` of the one company whose name and postcode/city match.

use serde::Deserialize;

use super::{ambiguous, failure, fetch_json, get, names_match, person, Found, Place};
use crate::company_contacts::lookup::extract::ContactSource;

const ENDPOINT: &str = "https://recherche-entreprises.api.gouv.fr/search";

#[derive(Deserialize)]
struct Response {
    #[serde(default)]
    results: Vec<Company>,
}

#[derive(Deserialize)]
struct Company {
    siren: Option<String>,
    nom_complet: Option<String>,
    nom_raison_sociale: Option<String>,
    siege: Option<Siege>,
    #[serde(default)]
    dirigeants: Vec<Dirigeant>,
}

#[derive(Deserialize)]
struct Siege {
    code_postal: Option<String>,
    libelle_commune: Option<String>,
}

#[derive(Deserialize)]
struct Dirigeant {
    nom: Option<String>,
    prenoms: Option<String>,
    qualite: Option<String>,
    denomination: Option<String>,
}

/// `JEAN-PIERRE` becomes `Jean-Pierre`; `LEMAIRE (LEMAIRE)` drops the parenthesis.
fn title(s: &str) -> String {
    let s = s.split('(').next().unwrap_or("");
    s.split_whitespace()
        .map(|w| {
            w.split('-')
                .map(|p| {
                    let mut c = p.chars();
                    c.next().map_or(String::new(), |f| {
                        f.to_uppercase()
                            .chain(c.flat_map(char::to_lowercase))
                            .collect()
                    })
                })
                .collect::<Vec<_>>()
                .join("-")
        })
        .collect::<Vec<_>>()
        .join(" ")
}

fn people(c: &Company, siren: &str) -> Vec<crate::company_contacts::lookup::LookupContact> {
    let url = format!("https://annuaire-entreprises.data.gouv.fr/entreprise/{siren}");
    c.dirigeants
        .iter()
        .filter(|d| d.denomination.is_none())
        .filter(|d| {
            !d.qualite
                .as_deref()
                .is_some_and(|q| q.to_lowercase().contains("commissaire aux comptes"))
        })
        .filter_map(|d| {
            let name = title(&format!(
                "{} {}",
                d.prenoms.as_deref().unwrap_or(""),
                d.nom.as_deref().unwrap_or("")
            ));
            (!name.is_empty()).then(|| {
                person(
                    name,
                    d.qualite.clone().filter(|q| !q.trim().is_empty()),
                    ContactSource::Registry,
                    url.clone(),
                )
            })
        })
        .collect()
}

/// The single matching company's people, or a warning when none/several match.
fn map(resp: Response, name: &str, place: &Place) -> Found {
    let hits: Vec<&Company> = resp
        .results
        .iter()
        .filter(|c| {
            [&c.nom_complet, &c.nom_raison_sociale]
                .into_iter()
                .flatten()
                .any(|n| names_match(n, name))
        })
        .filter(|c| {
            let s = c.siege.as_ref();
            place.matches(
                s.and_then(|s| s.code_postal.as_deref()),
                s.and_then(|s| s.libelle_commune.as_deref()),
            )
        })
        .collect();
    match hits.as_slice() {
        [c] => match c
            .siren
            .as_deref()
            .filter(|s| s.chars().all(|c| c.is_ascii_digit()))
        {
            Some(siren) => Found {
                contacts: people(c, siren),
                warnings: Vec::new(),
            },
            None => Found::warn(ambiguous("French register")),
        },
        _ => Found::warn(ambiguous("French register")),
    }
}

pub(super) async fn lookup(name: &str, place: &Place) -> Found {
    let mut query = vec![("q", name), ("per_page", "5")];
    if let Some(p) = place.postcode.as_deref() {
        query.push(("code_postal", p));
    }
    match fetch_json::<Response>(get(ENDPOINT).query(&query)).await {
        Ok(resp) => map(resp, name, place),
        Err(e) => Found::warn(failure("French register", &e)),
    }
}

#[cfg(test)]
mod tests;
