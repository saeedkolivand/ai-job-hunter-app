//! Nearby companies: organisations on OpenStreetMap within a radius of a point,
//! via the public Overpass API. Transient — nothing is stored.
//!
//! The query is built from [`CATEGORIES`] (user-facing bucket → OSM tags), the
//! response is mapped by the pure [`parse`], and only the chosen center
//! coordinates + radius leave the machine (see `tests/egress.rs`).

use std::collections::HashSet;
use std::time::Duration;

use serde::Serialize;
use serde_json::Value;

use crate::error::{AppError, AppResult};

const OVERPASS_URL: &str = "https://overpass-api.de/api/interpreter";
const TIMEOUT: Duration = Duration::from_secs(30);
const MIN_RADIUS_KM: f64 = 1.0;
const MAX_RADIUS_KM: f64 = 50.0;
/// Display strings are untrusted OSM data: clamp what reaches the renderer.
const MAX_TEXT_CHARS: usize = 200;

/// Category id → OSM `(key, value)` pairs; `"*"` matches any value. Adding a
/// category is one row. `any` is `office=company` plus every row here.
pub const CATEGORIES: &[(&str, &[(&str, &str)])] = &[
    (
        "software",
        &[
            ("office", "it"),
            ("office", "software"),
            ("office", "telecommunication"),
        ],
    ),
    (
        "engineering",
        &[("office", "engineer"), ("office", "architect")],
    ),
    (
        "finance",
        &[
            ("office", "financial"),
            ("office", "accountant"),
            ("office", "insurance"),
            ("office", "tax_advisor"),
            ("office", "financial_advisor"),
        ],
    ),
    (
        "consulting",
        &[("office", "consulting"), ("office", "advertising_agency")],
    ),
    ("manufacturing", &[("industrial", "*"), ("craft", "*")]),
    ("healthcare", &[("healthcare", "*")]),
    (
        "logistics",
        &[
            ("office", "logistics"),
            ("industrial", "warehouse"),
            ("industrial", "distribution_center"),
        ],
    ),
    ("any", &[("office", "company")]),
];

const ANY: &str = "any";

/// The tag pairs a category searches, or `None` for an unknown id.
fn tag_pairs(category: &str) -> Option<Vec<(&'static str, &'static str)>> {
    let own = CATEGORIES.iter().find(|(id, _)| *id == category)?.1;
    let mut pairs = own.to_vec();
    if category == ANY {
        pairs.extend(
            CATEGORIES
                .iter()
                .filter(|(id, _)| *id != ANY)
                .flat_map(|(_, p)| p.iter().copied()),
        );
    }
    Some(pairs)
}

/// Overpass QL for every named element carrying one of the category's tags.
/// Callers validate `category` first; an unknown id yields an empty union.
pub fn build_query(lat: f64, lon: f64, radius_m: u32, category: &str) -> String {
    let mut q = String::from("[out:json][timeout:25];(");
    for (k, v) in tag_pairs(category).unwrap_or_default() {
        let tag = if v == "*" {
            format!("[\"{k}\"]")
        } else {
            format!("[\"{k}\"=\"{v}\"]")
        };
        q.push_str(&format!(
            "nwr{tag}[\"name\"](around:{radius_m},{lat:.6},{lon:.6});"
        ));
    }
    q.push_str(");out center 200;");
    q
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NearbyCompany {
    pub name: String,
    /// The matched OSM tag, `key=value` (e.g. `office=it`).
    pub category: String,
    pub lat: f64,
    pub lon: f64,
    pub distance_km: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub address: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub website: Option<String>,
    pub osm_url: String,
}

/// Great-circle distance in km between two WGS84 points.
pub fn haversine_km(a: (f64, f64), b: (f64, f64)) -> f64 {
    let (dlat, dlon) = ((b.0 - a.0).to_radians(), (b.1 - a.1).to_radians());
    let h = (dlat / 2.0).sin().powi(2)
        + a.0.to_radians().cos() * b.0.to_radians().cos() * (dlon / 2.0).sin().powi(2);
    2.0 * 6371.0088 * h.sqrt().asin()
}

fn tag<'a>(tags: &'a Value, key: &str) -> Option<&'a str> {
    tags.get(key)
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
}

fn clamp(s: &str) -> String {
    s.chars().take(MAX_TEXT_CHARS).collect()
}

fn address(tags: &Value) -> Option<String> {
    let join = |keys: [&str; 2]| {
        keys.iter()
            .filter_map(|k| tag(tags, k))
            .collect::<Vec<_>>()
            .join(" ")
    };
    let parts: Vec<String> = [
        join(["addr:street", "addr:housenumber"]),
        join(["addr:postcode", "addr:city"]),
    ]
    .into_iter()
    .filter(|p| !p.is_empty())
    .collect();
    (!parts.is_empty()).then(|| clamp(&parts.join(", ")))
}

fn website(tags: &Value) -> Option<String> {
    ["website", "contact:website"]
        .iter()
        .filter_map(|k| tag(tags, k))
        .find(|u| u.starts_with("http://") || u.starts_with("https://"))
        .map(clamp)
}

/// Map an Overpass `out center` body to companies near `origin`, nearest first.
/// Pure — unit-tested against a captured response. `category` labels each row
/// with the first of its tag pairs the element matches.
pub fn parse(body: &Value, origin: (f64, f64), category: &str) -> Vec<NearbyCompany> {
    let pairs = tag_pairs(category).unwrap_or_default();
    let mut seen = HashSet::new();
    let mut out: Vec<NearbyCompany> = body
        .get("elements")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .filter_map(|el| {
            let tags = el.get("tags")?;
            let name = tag(tags, "name")?;
            let point = el.get("center").unwrap_or(el);
            let (lat, lon) = (point.get("lat")?.as_f64()?, point.get("lon")?.as_f64()?);
            let key = (
                name.to_lowercase(),
                (lat * 1000.0).round() as i64,
                (lon * 1000.0).round() as i64,
            );
            if !seen.insert(key) {
                return None;
            }
            let label = pairs.iter().find_map(|(k, v)| {
                let actual = tag(tags, k)?;
                (*v == "*" || actual == *v).then(|| format!("{k}={actual}"))
            })?;
            Some(NearbyCompany {
                name: clamp(name),
                category: label,
                lat,
                lon,
                distance_km: haversine_km(origin, (lat, lon)),
                address: address(tags),
                website: website(tags),
                osm_url: format!(
                    "https://www.openstreetmap.org/{}/{}",
                    el.get("type")?.as_str()?,
                    el.get("id")?.as_i64()?
                ),
            })
        })
        .collect();
    out.sort_by(|a, b| a.distance_km.total_cmp(&b.distance_km));
    out
}

/// Overpass signals overload with 429/502/504; surface one retriable message.
fn status_error(status: reqwest::StatusCode) -> AppError {
    match status.as_u16() {
        429 | 502 | 504 => AppError::RateLimited(
            "OpenStreetMap service is busy, try again in a minute".to_string(),
        ),
        _ => AppError::Network(format!("OpenStreetMap service returned {status}")),
    }
}

/// Validate and normalise the request: `(radius_m, category)`.
fn validate(lat: f64, lon: f64, radius_km: f64, category: &str) -> AppResult<u32> {
    let finite = lat.is_finite() && lon.is_finite() && radius_km.is_finite();
    if !finite || !(-90.0..=90.0).contains(&lat) || !(-180.0..=180.0).contains(&lon) {
        return Err(AppError::Validation("Invalid coordinates".to_string()));
    }
    if tag_pairs(category).is_none() {
        return Err(AppError::Validation(format!(
            "Unknown company category: {category}"
        )));
    }
    Ok((radius_km.clamp(MIN_RADIUS_KM, MAX_RADIUS_KM) * 1000.0).round() as u32)
}

async fn fetch(endpoint: &str, query: &str) -> AppResult<Value> {
    let response = crate::net::http::shared()
        .post(endpoint)
        .header(reqwest::header::USER_AGENT, "ai-job-hunter/1.0")
        .header(
            reqwest::header::CONTENT_TYPE,
            "application/x-www-form-urlencoded",
        )
        .body(format!("data={}", urlencoding::encode(query)))
        .timeout(TIMEOUT)
        .send()
        .await
        .map_err(|e| {
            let e = e.without_url();
            if e.is_timeout() {
                AppError::Timeout("OpenStreetMap service timed out, try again".to_string())
            } else {
                AppError::Network(e.to_string())
            }
        })?;
    if !response.status().is_success() {
        return Err(status_error(response.status()));
    }
    crate::net::http::read_json_capped(response, crate::net::http::DEFAULT_MAX_BODY_BYTES).await
}

/// Companies on OpenStreetMap within `radius_km` (clamped to 1..=50) of the
/// point, nearest first, at most 200. One request per call; no retries.
#[tauri::command]
pub async fn nearby_companies_search(
    lat: f64,
    lon: f64,
    radius_km: f64,
    category: String,
) -> AppResult<Vec<NearbyCompany>> {
    let radius_m = validate(lat, lon, radius_km, &category)?;
    let body = fetch(OVERPASS_URL, &build_query(lat, lon, radius_m, &category)).await?;
    Ok(parse(&body, (lat, lon), &category))
}

#[cfg(test)]
mod tests;
