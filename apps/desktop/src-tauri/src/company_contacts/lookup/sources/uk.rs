//! UK: Companies House, only with the user's own API key (HTTP Basic, key as
//! username). No redirects: a 3xx must never carry the key elsewhere.

use std::sync::LazyLock;

use serde::Deserialize;

use super::{
    ambiguous, failure, fetch_json, names_match, person, FetchError, Found, Place, DESCRIPTIVE_UA,
    REQUEST_TIMEOUT,
};
use crate::company_contacts::lookup::extract::ContactSource;
use crate::company_contacts::lookup::warning::{LookupWarning, LookupWarningCode as W};
use crate::company_contacts::lookup::LookupContact;
use crate::ipc_contracts::provider_slots::COMPANIES_HOUSE_KEY;
use crate::net::http::build_no_redirect_client;

const API: &str = "https://api.company-information.service.gov.uk";
const LABEL: &str = "Companies House";

static CLIENT: LazyLock<Option<reqwest::Client>> =
    LazyLock::new(|| build_no_redirect_client(REQUEST_TIMEOUT).ok());

#[derive(Deserialize)]
struct Search {
    #[serde(default)]
    items: Vec<Company>,
}

#[derive(Deserialize)]
struct Company {
    title: Option<String>,
    company_number: Option<String>,
    address: Option<Address>,
}

#[derive(Deserialize)]
struct Address {
    postal_code: Option<String>,
    locality: Option<String>,
}

#[derive(Deserialize)]
struct Officers {
    #[serde(default)]
    items: Vec<Officer>,
    total_results: Option<usize>,
}

#[derive(Deserialize)]
struct Officer {
    name: Option<String>,
    officer_role: Option<String>,
    resigned_on: Option<String>,
}

/// 401 and 429 get their own message; everything else is a generic failure.
fn status_warning(e: &FetchError) -> LookupWarning {
    match e {
        FetchError::Status(401) => LookupWarning::new(W::KeyInvalid).source(LABEL),
        FetchError::Status(429) => LookupWarning::new(W::RateLimited).source(LABEL),
        e => failure(LABEL, e),
    }
}

fn title_case(s: &str) -> String {
    s.split_whitespace()
        .map(|w| {
            let mut c = w.chars();
            c.next().map_or(String::new(), |f| {
                f.to_uppercase()
                    .chain(c.flat_map(char::to_lowercase))
                    .collect()
            })
        })
        .collect::<Vec<_>>()
        .join(" ")
}

/// `SMITH, John Andrew` becomes `John Andrew Smith`.
fn reorder(name: &str) -> String {
    match name.split_once(',') {
        Some((last, first)) => format!("{} {}", first.trim(), title_case(last))
            .trim()
            .to_string(),
        None => name.trim().to_string(),
    }
}

fn pick(search: Search, name: &str, place: &Place) -> Option<String> {
    let hits: Vec<&Company> = search
        .items
        .iter()
        .filter(|c| c.title.as_deref().is_some_and(|t| names_match(t, name)))
        .filter(|c| {
            let a = c.address.as_ref();
            place.matches(
                a.and_then(|a| a.postal_code.as_deref()),
                a.and_then(|a| a.locality.as_deref()),
            )
        })
        .collect();
    let [c] = hits.as_slice() else { return None };
    c.company_number
        .clone()
        .filter(|n| !n.is_empty() && n.chars().all(|c| c.is_ascii_alphanumeric()))
}

fn people(officers: Officers, number: &str) -> Vec<LookupContact> {
    let url = format!(
        "https://find-and-update.company-information.service.gov.uk/company/{number}/officers"
    );
    officers
        .items
        .into_iter()
        .filter(|o| o.resigned_on.is_none())
        .filter_map(|o| {
            let role = match o.officer_role.as_deref()? {
                "director" => "Director",
                "secretary" => "Secretary",
                _ => return None,
            };
            let name = reorder(o.name.as_deref()?);
            (!name.is_empty()).then(|| {
                person(
                    name,
                    Some(role.into()),
                    ContactSource::Registry,
                    url.clone(),
                )
            })
        })
        .collect()
}

/// One page (the API maximum) is all we read: when more officers exist than it
/// held and none of the returned ones is active, resigned ones may have crowded
/// the active ones out, so say so rather than report "no officers".
fn officers_found(officers: Officers, number: &str) -> Found {
    let truncated = officers
        .total_results
        .is_some_and(|t| t > officers.items.len());
    let contacts = people(officers, number);
    let warnings = if contacts.is_empty() && truncated {
        vec![LookupWarning::new(W::OfficersIncomplete).source(LABEL)]
    } else {
        Vec::new()
    };
    Found { contacts, warnings }
}

pub(super) async fn lookup(name: &str, place: &Place) -> Found {
    let key = match crate::credentials::read_credential(&format!("ai:{COMPANIES_HOUSE_KEY}")) {
        Ok(Some(k)) => k,
        _ => return Found::default(),
    };
    let Some(client) = CLIENT.as_ref() else {
        return Found::warn(failure(
            LABEL,
            &FetchError::Other("HTTP client unavailable".into()),
        ));
    };
    let get = |url: String| {
        client
            .get(url)
            .basic_auth(key.trim(), Some(""))
            .header(reqwest::header::USER_AGENT, DESCRIPTIVE_UA)
    };
    let search =
        get(format!("{API}/search/companies")).query(&[("q", name), ("items_per_page", "5")]);
    let search = match fetch_json::<Search>(search).await {
        Ok(s) => s,
        Err(e) => return Found::warn(status_warning(&e)),
    };
    let Some(number) = pick(search, name, place) else {
        return Found::warn(ambiguous(LABEL));
    };
    let officers =
        get(format!("{API}/company/{number}/officers")).query(&[("items_per_page", "100")]);
    match fetch_json::<Officers>(officers).await {
        Ok(o) => officers_found(o, &number),
        Err(e) => Found::warn(status_warning(&e)),
    }
}

#[cfg(test)]
mod tests;
