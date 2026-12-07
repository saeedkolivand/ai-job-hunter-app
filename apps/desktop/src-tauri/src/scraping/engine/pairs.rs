//! Multi-pair scrape: run one [`BoardSearchInput`] per (title, location) pair
//! through the ordinary board pass, then merge. See `scraping::search_pairs`.
//!
//! A WRAPPER over [`ScraperEngine::scrape_pass`], not a loop inside it: the pass
//! owns the permit and the board fan-out, and this owns what spans pairs - the
//! one job token, the cancel check between pairs, one board-health record per
//! run, and the cross-pair dedup. A single pair delegates straight to the pass,
//! so it behaves exactly as `scrape_boards` always did.

use std::collections::{HashMap, HashSet};
use std::sync::Arc;

use parking_lot::Mutex;

use super::dedup::dedup_cross_source;
use super::{BoardScrapeSummary, QueueHook, ScraperEngine};
use crate::scraping::types::{BoardSearchInput, JobPosting, Scraper};

/// What one pair's pass returned, before the cross-pair merge.
pub struct PairRun {
    /// The search this pair ran, as handed to the pass (country code already filled).
    pub input: BoardSearchInput,
    pub postings: Vec<JobPosting>,
    pub summaries: Vec<BoardScrapeSummary>,
}

/// A whole multi-pair run: the merged view plus each pair's own result.
pub struct PairsOutcome {
    /// Every pair's postings, concatenated in pair order and cross-source deduped.
    pub postings: Vec<JobPosting>,
    /// One summary per board: counts summed over pairs, health folded once.
    pub summaries: Vec<BoardScrapeSummary>,
    /// Per-pair results, in pair order; a cancelled run holds only the pairs that ran.
    /// Posting history is recorded from these, one search key per pair.
    pub runs: Vec<PairRun>,
}

impl ScraperEngine {
    /// [`Self::scrape_pairs_with_resolver`] against the real registry and data dir.
    #[allow(clippy::too_many_arguments)]
    pub async fn scrape_pairs_queued(
        &self,
        boards: &[String],
        pairs: Vec<BoardSearchInput>,
        job_id: String,
        on_progress: Option<Arc<dyn Fn(f32) + Send + Sync>>,
        on_item: Option<Arc<dyn Fn(JobPosting) + Send + Sync>>,
        company_overrides: Option<&HashMap<String, Vec<String>>>,
        queue_hook: Option<QueueHook>,
    ) -> anyhow::Result<PairsOutcome> {
        self.scrape_pairs_with_resolver(
            boards,
            pairs,
            job_id,
            on_progress,
            on_item,
            &crate::platform::config::data_dir(),
            |id| {
                crate::scraping::boards::get(id)
                    .ok_or_else(|| anyhow::anyhow!("Unknown board: {id}"))
            },
            company_overrides,
            queue_hook,
        )
        .await
    }

    /// Run `pairs` sequentially under ONE `job_id`/cancel token and merge.
    ///
    /// - Each pair takes the engine permit in turn (a queued run may wait between
    ///   pairs, never holding a slot across them).
    /// - Progress is rescaled so the run reports one 0..1 sweep, not N.
    /// - A live item already streamed by an earlier pair is not streamed again.
    /// - Cancellation is checked before every pair; a cancel with results in hand
    ///   returns them, a cancel with none is `Err("scrape cancelled")` as in a
    ///   single pass.
    /// - Board health is recorded once over the merged summaries, skipped on cancel.
    #[allow(clippy::too_many_arguments)]
    pub(crate) async fn scrape_pairs_with_resolver<F>(
        &self,
        boards: &[String],
        pairs: Vec<BoardSearchInput>,
        job_id: String,
        on_progress: Option<Arc<dyn Fn(f32) + Send + Sync>>,
        on_item: Option<Arc<dyn Fn(JobPosting) + Send + Sync>>,
        data_dir: &std::path::Path,
        resolve: F,
        company_overrides: Option<&HashMap<String, Vec<String>>>,
        queue_hook: Option<QueueHook>,
    ) -> anyhow::Result<PairsOutcome>
    where
        F: Fn(&str) -> anyhow::Result<&'static dyn Scraper>,
    {
        let n = pairs.len();
        if n == 0 {
            return Err(anyhow::anyhow!("at least one search is required"));
        }
        if n == 1 {
            let input = pairs.into_iter().next().expect("one pair");
            let key_input = input.clone();
            let (postings, summaries) = self
                .scrape_pass(
                    boards,
                    input,
                    job_id,
                    on_progress,
                    on_item,
                    data_dir,
                    resolve,
                    company_overrides,
                    queue_hook,
                    true,
                )
                .await?;
            let runs = vec![PairRun {
                input: key_input,
                postings: postings.clone(),
                summaries: summaries.clone(),
            }];
            return Ok(PairsOutcome {
                postings,
                summaries,
                runs,
            });
        }

        // Pre-register so every pass reuses (never mints, never removes) this token.
        let (parent, we_minted) = self.jobs.get_or_register(&job_id).await;
        let streamed: Arc<Mutex<HashSet<String>>> = Arc::default();
        let mut runs: Vec<PairRun> = Vec::with_capacity(n);
        let mut failure = None;
        for (i, input) in pairs.into_iter().enumerate() {
            if parent.is_cancelled() {
                break;
            }
            let progress = on_progress.clone().map(|f| {
                Arc::new(move |p: f32| f((i as f32 + p) / n as f32))
                    as Arc<dyn Fn(f32) + Send + Sync>
            });
            let item = on_item.clone().map(|f| {
                let streamed = streamed.clone();
                Arc::new(move |p: JobPosting| {
                    let key = crate::scraping::boards::common::canonical_job_key(
                        &p.url, &p.title, &p.company,
                    );
                    if streamed.lock().insert(key) {
                        f(p);
                    }
                }) as Arc<dyn Fn(JobPosting) + Send + Sync>
            });
            let key_input = input.clone();
            match self
                .scrape_pass(
                    boards,
                    input,
                    job_id.clone(),
                    progress,
                    item,
                    data_dir,
                    &resolve,
                    company_overrides,
                    queue_hook.clone(),
                    false,
                )
                .await
            {
                Ok((postings, summaries)) => runs.push(PairRun {
                    input: key_input,
                    postings,
                    summaries,
                }),
                Err(e) => {
                    failure = Some(e);
                    break;
                }
            }
        }
        if we_minted {
            self.jobs.unregister(&job_id).await;
        }

        let cancelled = parent.is_cancelled();
        let merged: Vec<JobPosting> = runs
            .iter()
            .flat_map(|r| r.postings.iter().cloned())
            .collect();
        if let Some(e) = failure {
            if !(cancelled && !merged.is_empty()) {
                return Err(e);
            }
        }
        if cancelled && merged.is_empty() {
            return Err(anyhow::anyhow!("scrape cancelled"));
        }

        let mut summaries = merge_summaries(runs.iter().map(|r| r.summaries.as_slice()));
        if !cancelled {
            let resolvable: HashSet<String> = summaries
                .iter()
                .filter(|s| resolve(&s.board).is_ok())
                .map(|s| s.board.clone())
                .collect();
            summaries = self.record_health(&job_id, summaries, &resolvable).await;
        }
        let before = merged.len();
        let postings = dedup_cross_source(merged);
        if postings.len() < before {
            log::info!(
                "[scrape] collapsed {} duplicate(s) across {n} searches",
                before - postings.len()
            );
        }
        Ok(PairsOutcome {
            postings,
            summaries,
            runs,
        })
    }
}

/// One summary per board (first-seen order) folded over every pair: `count`
/// summed; `error`/`skipped`/`truncated` the first pair's that had one; `notes`
/// unioned. `health` is left unset - it is attached once, after the merge.
fn merge_summaries<'a>(
    per_pair: impl Iterator<Item = &'a [BoardScrapeSummary]>,
) -> Vec<BoardScrapeSummary> {
    let mut out: Vec<BoardScrapeSummary> = Vec::new();
    for s in per_pair.flatten() {
        match out.iter_mut().find(|m| m.board == s.board) {
            None => out.push(BoardScrapeSummary {
                health: None,
                ..s.clone()
            }),
            Some(m) => {
                m.count += s.count;
                m.error = m.error.take().or_else(|| s.error.clone());
                m.skipped = m.skipped.take().or_else(|| s.skipped.clone());
                m.truncated = m.truncated.take().or_else(|| s.truncated.clone());
                for note in &s.notes {
                    if !m.notes.contains(note) {
                        m.notes.push(note.clone());
                    }
                }
            }
        }
    }
    out
}
