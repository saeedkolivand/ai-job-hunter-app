//! The deserialize-side shape of [`AutopilotTarget`]: the current fields plus the
//! pre-multi-search `query`/`location`/`countryCode`, folded together by
//! `From`. Every record in an existing `autopilots.json` has the legacy shape, so
//! this is a persisted-format seam, not a convenience.

use serde::Deserialize;

use super::model::{
    default_top_n, parse_date_filter_lenient, parse_work_types_lenient, string_or_vec,
    AutopilotTarget,
};
use crate::scraping::search_pairs::{legacy_locations, SearchLocation};

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct AutopilotTargetWire {
    #[serde(alias = "board", deserialize_with = "string_or_vec")]
    boards: Vec<String>,
    #[serde(default)]
    queries: Vec<String>,
    /// Legacy single `query` (string, or an array). Used only when `queries` is empty.
    #[serde(default, deserialize_with = "string_or_vec")]
    query: Vec<String>,
    #[serde(default)]
    locations: Vec<SearchLocation>,
    // Legacy single location. Used only when `locations` is empty.
    #[serde(default)]
    location: Option<String>,
    #[serde(default)]
    country_code: Option<String>,
    #[serde(default, deserialize_with = "parse_work_types_lenient")]
    work_types: Option<Vec<crate::scraping::types::WorkType>>,
    pages: u32,
    #[serde(default, deserialize_with = "parse_date_filter_lenient")]
    date_filter: Option<String>,
    #[serde(default = "default_top_n")]
    top_n: u32,
    #[serde(default)]
    watched_companies_only: Option<bool>,
}

impl From<AutopilotTargetWire> for AutopilotTarget {
    fn from(w: AutopilotTargetWire) -> Self {
        let locations = if w.locations.is_empty() {
            legacy_locations(w.location, w.country_code)
        } else {
            w.locations
        };
        let queries = if w.queries.is_empty() {
            w.query
        } else {
            w.queries
        };
        Self {
            boards: w.boards,
            queries,
            locations,
            work_types: w.work_types,
            pages: w.pages,
            date_filter: w.date_filter,
            top_n: w.top_n,
            watched_companies_only: w.watched_companies_only,
        }
    }
}
