//! Photon (photon.komoot.io, OpenStreetMap data) fallback for the nearby-companies
//! search while Overpass is busy. Reduced fidelity: nearest-first, hard-capped at
//! [`PHOTON_LIMIT`] rows, and no website/email/phone (Photon carries no contact
//! tags). Same privacy contract as Overpass: rounded center + radius + tags only.

use std::collections::HashSet;
use std::time::Duration;

use serde_json::Value;

use super::{
    address, clamp, haversine_km, send_error, status_error, tag, tag_pairs, NearbyCompany,
    QUERY_SLACK_M,
};
use crate::error::{AppError, AppResult};

pub(super) const PHOTON_URL: &str = "https://photon.komoot.io/reverse";
/// Photon's own hard cap on a reverse query.
pub(super) const PHOTON_LIMIT: usize = 50;
const TIMEOUT: Duration = Duration::from_secs(15);

/// Every Overpass failure falls back (any status, network, timeout, remark,
/// body/JSON error) except our own validation, which Photon cannot fix.
pub(super) fn should_fall_back(e: &AppError) -> bool {
    !matches!(e, AppError::Validation(_))
}

/// Reverse-geocode URL for the category's tag pairs (`osm_tag=key:value`, or
/// `osm_tag=key` for a `"*"` value). Center rounded to 3 decimals and the radius
/// (km) widened by the rounding slack, exactly as for Overpass. `dedupe=0`:
/// Photon would otherwise merge same name+postcode+type rows before our
/// position-based dedupe.
pub(super) fn build_url(
    endpoint: &str,
    (lat, lon): (f64, f64),
    radius_m: u32,
    category: &str,
) -> String {
    let km = f64::from(radius_m + QUERY_SLACK_M) / 1000.0;
    let mut url =
        format!("{endpoint}?lat={lat:.3}&lon={lon:.3}&radius={km}&limit={PHOTON_LIMIT}&dedupe=0");
    for (k, v) in tag_pairs(category).unwrap_or_default() {
        if v == "*" {
            url.push_str(&format!("&osm_tag={k}"));
        } else {
            url.push_str(&format!("&osm_tag={k}:{v}"));
        }
    }
    url
}

pub(super) async fn fetch(url: &str) -> AppResult<Value> {
    let response = crate::net::http::shared()
        .get(url)
        .header(reqwest::header::USER_AGENT, "ai-job-hunter/1.0")
        .timeout(TIMEOUT)
        .send()
        .await
        .map_err(send_error)?;
    if !response.status().is_success() {
        return Err(status_error(response.status()));
    }
    crate::net::http::read_json_capped(response, crate::net::http::DEFAULT_MAX_BODY_BYTES).await
}

/// Map a Photon `FeatureCollection` to companies within `radius_km` of
/// `origin`, nearest first, deduped by name + rounded position. Pure.
pub(super) fn parse_photon(body: &Value, origin: (f64, f64), radius_km: f64) -> Vec<NearbyCompany> {
    let mut seen = HashSet::new();
    let mut out: Vec<NearbyCompany> = body
        .get("features")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .filter_map(|f| {
            let props = f.get("properties")?;
            let name = tag(props, "name")?;
            let coords = f.get("geometry")?.get("coordinates")?.as_array()?;
            let (lon, lat) = (coords.first()?.as_f64()?, coords.get(1)?.as_f64()?);
            let distance_km = haversine_km(origin, (lat, lon));
            if distance_km > radius_km {
                return None;
            }
            let osm_type = match tag(props, "osm_type")? {
                "N" => "node",
                "W" => "way",
                "R" => "relation",
                _ => return None,
            };
            let category = format!("{}={}", tag(props, "osm_key")?, tag(props, "osm_value")?);
            let osm_id = props.get("osm_id")?.as_i64()?;
            let key = (
                name.to_lowercase(),
                (lat * 1000.0).round() as i64,
                (lon * 1000.0).round() as i64,
            );
            if !seen.insert(key) {
                return None;
            }
            Some(NearbyCompany {
                name: clamp(name),
                category,
                lat,
                lon,
                distance_km,
                address: address(props, ["street", "housenumber", "postcode", "city"]),
                postcode: tag(props, "postcode").map(clamp),
                city: tag(props, "city").map(clamp),
                website: None,
                email: None,
                phone: None,
                osm_url: format!("https://www.openstreetmap.org/{osm_type}/{osm_id}"),
            })
        })
        .collect();
    out.sort_by(|a, b| a.distance_km.total_cmp(&b.distance_km));
    out
}

#[cfg(test)]
mod tests;
