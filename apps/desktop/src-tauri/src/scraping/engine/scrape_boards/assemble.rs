//! `assemble_results` — the summary-assembly phase of
//! `scrape_boards_with_resolver_and_overrides`, split out for R8.

use std::collections::HashMap;

use crate::scraping::types::JobPosting;

use super::super::BoardScrapeSummary;
use super::{FanOutSinks, RequestedFilters};

/// Assemble per-board [`BoardScrapeSummary`]s from `run_boards`'s results,
/// applying the central location/work-type post-filter as a SAFETY NET (a
/// no-op when the live `keep_item` gate already ran — see `KeepItemFn`'s
/// cap/filter ordering doc). Pure extraction of the former inline loop in
/// `scrape_boards_with_resolver_and_overrides` (issue #1280 review round) —
/// same statements, same order, only the outer locals now read from `filters`/
/// `sinks` instead of the function's own scope.
///
/// Returns `(all_postings, summaries, any_recovered_items)` — `any_recovered_items`
/// feeds the F6 cancel-with-nothing-recovered check right after this call.
pub(super) fn assemble_results(
    results: Vec<(String, anyhow::Result<Vec<JobPosting>>)>,
    name_to_idx: &HashMap<String, usize>,
    mut slot_summaries: Vec<Option<BoardScrapeSummary>>,
    filters: &RequestedFilters,
    sinks: &FanOutSinks,
) -> (Vec<JobPosting>, Vec<BoardScrapeSummary>, bool) {
    let mut all_postings: Vec<JobPosting> = Vec::new();
    // F6 — true only when at least one board returned a non-empty Ok.
    let mut any_recovered_items = false;

    // Fill run results back into their original positions.
    for (board, res) in results {
        let idx = name_to_idx[&board];
        match res {
            Ok(postings) => {
                // Central location post-filter (trust PR F, see `location_filter`)
                // — a SAFETY NET here, not the primary filter: a no-op when the
                // live gate already ran (see `KeepItemFn`), the only filtering
                // pass otherwise (callers with no live on_item, e.g. tests).
                let (postings, post_hoc_dropped) = match &filters.requested_location {
                    Some(req) if filters.non_location_boards.contains(&board) => {
                        super::super::location_filter::filter_postings(postings, req)
                    }
                    _ => (postings, 0),
                };
                // Central work-type post-filter — the identical safety-net shape,
                // one line down: a no-op when the live gate already ran, the only
                // filtering pass otherwise.
                let (postings, wt_post_hoc_dropped) = match &filters.requested_work_types {
                    Some(wanted) if filters.non_work_type_boards.contains(&board) => {
                        super::super::work_type_filter::filter_postings(postings, wanted)
                    }
                    _ => (postings, 0),
                };
                if !postings.is_empty() {
                    any_recovered_items = true;
                }
                // A partial harvest (paginated board that failed on a later page)
                // is surfaced here so it is not indistinguishable from a complete
                // run; a board that completed its pages has no map entry.
                let truncated = sinks
                    .truncations
                    .lock()
                    .ok()
                    .and_then(|mut m| m.remove(&board));
                // `notes` (plural) can now carry MULTIPLE independent honesty
                // signals at once — see `BoardScrapeSummary::notes`. Order fixes
                // the precedence: the board's own note (if any) first, then
                // location, then work type.
                let mut board_notes: Vec<String> = sinks
                    .notes
                    .lock()
                    .ok()
                    .and_then(|mut m| m.remove(&board))
                    .into_iter()
                    .collect();
                // Combine the live gate's drop count with this pass's.
                let live_location_dropped = sinks
                    .location_drops
                    .lock()
                    .ok()
                    .and_then(|mut m| m.remove(&board))
                    .unwrap_or(0);
                let location_dropped = live_location_dropped + post_hoc_dropped;
                // UNCONDITIONAL (incl. dropped==0): a location was requested and
                // this board doesn't honor it server-side, so its results were
                // never authoritative for that location regardless of whether any
                // row actually got dropped this run — the picker/chips must say so
                // every time, not just when there happened to be a drop. Emitting
                // only on dropped>0 let a non-supporting board with 0 drops read as
                // indistinguishable from a supporting one ("all ok"), half-telling
                // the 17/23-boards-ignore-location story. Deliberate consequence:
                // any run touching a non-supporting board with a location set no
                // longer collapses to a clean chip — that's intended honesty, not
                // a bug (stage-2 renders n=0 as a plain "location filtered
                // locally" marker, n>0 as the count).
                if filters.non_location_boards.contains(&board)
                    && filters.requested_location.is_some()
                {
                    // Surface via the existing note side-channel using the PR D
                    // `kind:value` grammar (cf. `broadened:<cc>`). Count only —
                    // never the raw location text (free-text PII). `notes` now
                    // holds every applicable signal (see the doc above), so this
                    // ADDS a `location-filtered` entry rather than only filling an
                    // empty slot — a board-native note no longer silently loses it.
                    board_notes.push(format!("location-filtered:{location_dropped}"));
                }
                // Combine the live gate's drop count with this pass's (work type).
                let live_wt_dropped = sinks
                    .work_type_drops
                    .lock()
                    .ok()
                    .and_then(|mut m| m.remove(&board))
                    .unwrap_or(0);
                let wt_dropped = live_wt_dropped + wt_post_hoc_dropped;
                // UNCONDITIONAL for the identical reason as `location-filtered`
                // above: a non-supporting board's results were never authoritative
                // for the requested work type regardless of whether a row happened
                // to drop this run.
                if filters.non_work_type_boards.contains(&board)
                    && filters.requested_work_types.is_some()
                {
                    board_notes.push(format!("work-type-filtered:{wt_dropped}"));
                }
                slot_summaries[idx] = Some(BoardScrapeSummary {
                    board,
                    count: postings.len(),
                    error: None,
                    skipped: None,
                    truncated,
                    notes: board_notes,
                    health: None,
                });
                all_postings.extend(postings);
            }
            Err(e) => {
                slot_summaries[idx] = Some(BoardScrapeSummary {
                    board,
                    count: 0,
                    error: Some(e.to_string()),
                    skipped: None,
                    truncated: None,
                    notes: Vec::new(),
                    health: None,
                });
            }
        }
    }

    // Flatten in input order — every slot is now Some (skips were filled above,
    // run results were filled by name_to_idx lookup).
    let summaries: Vec<BoardScrapeSummary> = slot_summaries.into_iter().flatten().collect();
    (all_postings, summaries, any_recovered_items)
}
