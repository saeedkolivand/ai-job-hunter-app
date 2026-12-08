//! Multi-title x multi-location search: the pair model.
//!
//! One user search may carry several job titles and several locations. Each
//! (title, location) PAIR is its own search for a source (CONTEXT.md: Search
//! pair), so a posting is judged against a repost per pair. This module owns the
//! pure part: the cap check and the expansion of one request-shaped
//! [`BoardSearchInput`] template into one input per pair. The engine loop that
//! runs them lives in `engine::pairs`.

use serde::{Deserialize, Serialize};

use super::BoardSearchInput;
use crate::error::{AppError, AppResult};
use crate::ipc_contracts::search_caps::{
    MAX_SEARCH_LOCATIONS, MAX_SEARCH_PAIRS, MAX_SEARCH_QUERIES,
};

/// One searched place: free text plus the market code of a picked geocode
/// suggestion. The wire shape of `SearchLocationSchema` (packages/shared).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchLocation {
    pub location: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub country_code: Option<String>,
}

/// The locations a legacy single-`location`/`countryCode` pair stands for: none
/// when neither was given. A bare `countryCode` becomes a location-less pair
/// (empty `location`, country kept), which [`expand`] turns back into
/// `location: None` + that country, so its market routing and history key are unchanged.
pub fn legacy_locations(
    location: Option<String>,
    country_code: Option<String>,
) -> Vec<SearchLocation> {
    match (location, country_code) {
        (None, None) => Vec::new(),
        (location, country_code) => vec![SearchLocation {
            location: location.unwrap_or_default(),
            country_code,
        }],
    }
}

/// Number of pairs `queries` x `locations` expands to (no location counts as one).
pub fn pair_count(queries: usize, locations: usize) -> usize {
    queries * locations.max(1)
}

/// Enforce the same caps `ScrapeBoardsRequestSchema`/`AutopilotTargetSchema`
/// state in Zod, at the Rust boundary (a caller need not have gone through Zod).
pub fn check_caps(queries: &[String], locations: &[SearchLocation]) -> AppResult<()> {
    if queries.is_empty() {
        return Err(AppError::Validation(
            "at least one query is required".into(),
        ));
    }
    if queries.len() > MAX_SEARCH_QUERIES {
        return Err(AppError::Validation(format!(
            "at most {MAX_SEARCH_QUERIES} queries per search"
        )));
    }
    if locations.len() > MAX_SEARCH_LOCATIONS {
        return Err(AppError::Validation(format!(
            "at most {MAX_SEARCH_LOCATIONS} locations per search"
        )));
    }
    if pair_count(queries.len(), locations.len()) > MAX_SEARCH_PAIRS {
        return Err(AppError::Validation(format!(
            "at most {MAX_SEARCH_PAIRS} title x location pairs per search"
        )));
    }
    Ok(())
}

/// Expand `template` into one input per (query, location) pair, queries outermost.
///
/// - `query`/`location`/`country_code` come from the pair; with no locations the
///   template's own `location`/`country_code` stay untouched (one pair).
/// - `latitude`/`longitude` are ONE point, so they survive only when the search
///   has at most one location; with several they are dropped (a Berlin pin must
///   not steer the Munich search). `radius_km` is a distance and applies to each.
/// - `provider_amount` (a metered upstream's spend target) is kept on the FIRST
///   pair only: it is the user's total, and repeating it per pair would bill it
///   N x M times. Later pairs run with the cheapest single-request form.
pub fn expand(
    template: &BoardSearchInput,
    queries: &[String],
    locations: &[SearchLocation],
) -> AppResult<Vec<BoardSearchInput>> {
    check_caps(queries, locations)?;
    let places: Vec<Option<&SearchLocation>> = if locations.is_empty() {
        vec![None]
    } else {
        locations.iter().map(Some).collect()
    };
    let one_point = locations.len() <= 1;
    let mut out = Vec::with_capacity(pair_count(queries.len(), locations.len()));
    for query in queries {
        for place in &places {
            let mut input = template.clone();
            input.query = query.clone();
            if let Some(p) = place {
                // Empty text WITH a country is the bare-country legacy pair (it never had a
                // location); an explicit empty `location` keeps its old `Some("")`.
                input.location = if p.location.is_empty() && p.country_code.is_some() {
                    None
                } else {
                    Some(p.location.clone())
                };
                input.country_code = p.country_code.clone();
            }
            if !one_point {
                input.latitude = None;
                input.longitude = None;
            }
            if !out.is_empty() {
                input.provider_amount = None;
            }
            out.push(input);
        }
    }
    Ok(out)
}

#[cfg(test)]
mod tests;
