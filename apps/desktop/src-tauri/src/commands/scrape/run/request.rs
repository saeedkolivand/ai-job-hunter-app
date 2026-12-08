//! Request-shaped inputs of `scrape_boards`: the per-request template, the
//! title x location lists (legacy single fields folded in) and the per-pair
//! country backfill. Split out of `run.rs` for R8.

use super::backfill_country_code_with;
use crate::ipc_contracts::scrape::ScrapeBoardsRequest;
use crate::scraping::search_pairs::{legacy_locations, SearchLocation};
use crate::scraping::{BoardSearchInput, WorkType};

/// Per-board page request budget. Each board clamps this down to its own page
/// cap; combined with the central `amount` cap, whichever limit is hit first
/// stops the scrape.
const MAX_PAGE_BUDGET: u32 = 10;

/// The request's [`BoardSearchInput`] before pair expansion: everything but the
/// title and place, which `expand` sets per pair. `requested_amount` is the count
/// the USER typed, already clamped by the caller.
pub(super) fn template_input(req: &ScrapeBoardsRequest, requested_amount: u32) -> BoardSearchInput {
    BoardSearchInput {
        // Overwritten per pair by `expand`.
        query: String::new(),
        location: None,
        // `amount` is the per-board cap: each board returns up to this many results.
        amount: requested_amount,
        pages: MAX_PAGE_BUDGET,
        // The ONLY path that sets a real provider spend target: here `amount` is
        // the count the USER actually typed, so a metered board (the aggregator)
        // may buy upstream calls up to it. Scheduled runs leave this `None` — see
        // `BoardSearchInput::provider_amount`.
        provider_amount: Some(requested_amount),
        date_filter: req.date_filter.clone(),
        // Structured search filters from the IPC request (ScrapeBoardsRequestSchema
        // in packages/shared). Optional, so absent fields stay None; LinkedIn's
        // search_paginated honors them and other boards ignore them. UI controls
        // for jobType/experienceLevel/etc. are a follow-up — only the contract +
        // propagation exist today. `work_types` is no longer in that bucket: it
        // normalises through the shared `WORK_TYPE_OPTIONS`/`WorkType` vocabulary.
        job_type: req.job_type.clone(),
        // Zod already restricts every entry to WORK_TYPE_OPTIONS; `WorkType::from_str`
        // is still the parser (never a raw cast) so an unrecognised entry is
        // dropped instead of silently miscoded — the same defensive posture the
        // rest of this module takes at an IPC boundary. A drop here is logged
        // (count only, never the raw string): silent on the manual-search path
        // today because Zod already blocks it, but this is the same
        // deserializer shape `AutopilotTarget` reuses on ITS persisted path,
        // where a future vocabulary rename landing here with nothing failing
        // is exactly the silent-widening failure mode this guards against.
        work_types: req.work_types.clone().map(|types| {
            let parsed: Vec<WorkType> = types.iter().filter_map(|s| s.parse().ok()).collect();
            let dropped = types.len() - parsed.len();
            if dropped > 0 {
                log::warn!(
                    "[scrape] dropped {dropped} unrecognised work-type entr{} from the request",
                    if dropped == 1 { "y" } else { "ies" }
                );
            }
            parsed
        }),
        experience_level: req.experience_level.clone(),
        easy_apply: req.easy_apply,
        actively_hiring: req.actively_hiring,
        verified: req.verified,
        sort_by: req.sort_by.clone(),
        country_code: req.country_code.clone(),
        latitude: req.latitude,
        longitude: req.longitude,
        radius_km: req.radius_km,
        // Company slugs for ATS boards with no global keyword search. Absent on
        // the wire → empty here, which is a no-op for every current board (none
        // read it yet); the 6 ATS boards will consume it in a follow-up.
        companies: req.companies.clone().unwrap_or_default(),
    }
}

/// The titles and locations a request searches, folding the legacy single
/// `query`/`location`/`countryCode` fields in when the lists are empty (an old
/// caller). Caps are checked by [`expand`], not here.
pub(super) fn request_search(req: &ScrapeBoardsRequest) -> (Vec<String>, Vec<SearchLocation>) {
    let queries = if req.queries.is_empty() {
        req.query.iter().cloned().collect()
    } else {
        req.queries.clone()
    };
    let locations = if req.locations.is_empty() {
        legacy_locations(req.location.clone(), req.country_code.clone())
    } else {
        req.locations
            .iter()
            .map(|l| SearchLocation {
                location: l.location.clone(),
                country_code: l.country_code.clone(),
            })
            .collect()
    };
    (queries, locations)
}

/// [`backfill_country_code_with`] over every pair, asking the geocoder once per
/// distinct typed location (five titles in one city are one lookup, not five).
/// False when the run was cancelled.
pub(super) async fn backfill_pairs(
    token: &tokio_util::sync::CancellationToken,
    pairs: &mut [BoardSearchInput],
) -> bool {
    backfill_pairs_with(token, pairs, |l| async move {
        crate::commands::geocoding::derive_country_code(l.as_deref()).await
    })
    .await
}

/// [`backfill_pairs`] with the lookup injected (no network in tests). Only a
/// code DERIVED for a pair that had none is cached: an explicit code belongs to
/// its own pair and must not become the market of the same text typed elsewhere.
async fn backfill_pairs_with<F, Fut>(
    token: &tokio_util::sync::CancellationToken,
    pairs: &mut [BoardSearchInput],
    lookup: F,
) -> bool
where
    F: Fn(Option<String>) -> Fut,
    Fut: std::future::Future<Output = Option<String>>,
{
    let mut derived: std::collections::HashMap<Option<String>, Option<String>> =
        std::collections::HashMap::new();
    for input in pairs {
        if input.country_code.is_some() {
            continue;
        }
        if let Some(cc) = derived.get(&input.location) {
            input.country_code = cc.clone();
            continue;
        }
        if !backfill_country_code_with(token, input, lookup(input.location.clone())).await {
            return false;
        }
        derived.insert(input.location.clone(), input.country_code.clone());
    }
    true
}

#[cfg(test)]
mod tests;
