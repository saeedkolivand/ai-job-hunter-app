//! Overpass-first search with the Photon fallback, plus the log rendering of a failure.

use serde::Serialize;

use super::{build_query, fetch, parse, photon, NearbyCompany, OVERPASS_URL, TIMEOUT};
use crate::error::AppError;
use crate::observability::sanitize_reason;

/// The command's answer: `limited` is true when the Photon fallback served it
/// (no website/email/phone, at most [`photon::PHOTON_LIMIT`] rows).
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NearbySearchResult {
    pub companies: Vec<NearbyCompany>,
    pub limited: bool,
}

/// `CODE "sanitized reason"` — the exact failure (e.g. the HTTP status) without
/// URLs, paths or coordinates, for the log line.
pub(super) fn describe(e: &AppError) -> String {
    format!("{} {:?}", e.code(), sanitize_reason(&e.to_string()))
}

/// Overpass first; on any Overpass failure but our own validation, Photon. If
/// Photon fails too the original Overpass error is returned. `Ok` carries the
/// serving source, `Err` the failed fallback's description, both for the log.
pub(super) async fn run(
    origin: (f64, f64),
    radius_m: u32,
    category: &str,
) -> Result<(NearbySearchResult, &'static str), (AppError, Option<String>)> {
    run_at(OVERPASS_URL, photon::PHOTON_URL, origin, radius_m, category).await
}

/// [`run`] with injectable endpoints (local stubs in tests).
async fn run_at(
    overpass_url: &str,
    photon_url: &str,
    (lat, lon): (f64, f64),
    radius_m: u32,
    category: &str,
) -> Result<(NearbySearchResult, &'static str), (AppError, Option<String>)> {
    let radius_km = f64::from(radius_m) / 1000.0;
    let query = build_query(lat, lon, radius_m, category);
    let err = match fetch(overpass_url, &query, TIMEOUT).await {
        Ok(body) => {
            let companies = parse(&body, (lat, lon), category, radius_km);
            let res = NearbySearchResult {
                companies,
                limited: false,
            };
            return Ok((res, "overpass"));
        }
        Err(e) if photon::should_fall_back(&e) => e,
        Err(e) => return Err((e, None)),
    };
    log::warn!(
        "[nearby] overpass failed error={}, trying photon",
        describe(&err)
    );
    let url = photon::build_url(photon_url, (lat, lon), radius_m, category);
    match photon::fetch(&url).await {
        Ok(body) => {
            let companies = photon::parse_photon(&body, (lat, lon), radius_km);
            let res = NearbySearchResult {
                companies,
                limited: true,
            };
            Ok((res, "photon"))
        }
        Err(pe) => Err((err, Some(describe(&pe)))),
    }
}

#[cfg(test)]
mod tests;
