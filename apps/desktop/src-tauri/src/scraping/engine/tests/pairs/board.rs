//! Fixture for the multi-pair engine tests: a board answering every search with
//! `[shared, "<query>-only"]`, which can fail or cancel a token mid-run.

use std::collections::HashMap;
use std::sync::{Arc, Mutex};

use super::super::super::*;
use super::super::support::*;
use crate::scraping::types::{BoardSearchInput, JobPosting, ScrapeContext, Scraper, ScraperMode};

/// A board that lists `[shared, "<query>-only"]` for every search, can fail, and
/// can cancel `token` once it has answered the search for `cancel_on`.
pub(super) struct PairBoard {
    fail: bool,
    /// Fails only the search for this query (a board that works for one pair).
    pub(super) fail_query: Option<&'static str>,
    cancel: Option<(String, tokio_util::sync::CancellationToken)>,
    pub(super) queries: Mutex<Vec<String>>,
}

impl PairBoard {
    /// Healthy except for the search for `query`.
    pub(super) fn failing_on(query: &'static str) -> &'static Self {
        let mut b = Self {
            fail: false,
            fail_query: None,
            cancel: None,
            queries: Mutex::default(),
        };
        b.fail_query = Some(query);
        Box::leak(Box::new(b))
    }

    pub(super) fn leak(
        fail: bool,
        cancel: Option<(&str, tokio_util::sync::CancellationToken)>,
    ) -> &'static Self {
        Box::leak(Box::new(Self {
            fail,
            fail_query: None,
            cancel: cancel.map(|(q, t)| (q.to_string(), t)),
            queries: Mutex::default(),
        }))
    }
}

pub(super) fn posting(title: &str, url: &str) -> JobPosting {
    JobPosting {
        id: url.to_string(),
        external_id: None,
        title: title.to_string(),
        company: "Acme".to_string(),
        location: None,
        url: url.to_string(),
        source: "pair-board".to_string(),
        description: None,
        requirements: None,
        posted_at: None,
        captured_at: 0,
        extra: HashMap::new(),
    }
}

#[async_trait::async_trait]
impl Scraper for PairBoard {
    fn id(&self) -> &'static str {
        "pair-board"
    }
    fn display_name(&self) -> &'static str {
        "Pair board"
    }
    fn mode(&self) -> ScraperMode {
        ScraperMode::Http
    }
    async fn search(
        &self,
        input: BoardSearchInput,
        ctx: ScrapeContext,
    ) -> anyhow::Result<Vec<JobPosting>> {
        self.queries.lock().unwrap().push(input.query.clone());
        if self.fail || self.fail_query == Some(input.query.as_str()) {
            return Err(anyhow::anyhow!("board error"));
        }
        let out = vec![
            posting("Shared Role", "https://acme.test/shared"),
            posting(
                &format!("{} Role", input.query),
                &format!("https://acme.test/{}", input.query),
            ),
        ];
        for p in &out {
            if let Some(on_item) = &ctx.on_item {
                on_item(p.clone());
            }
        }
        if let Some((q, token)) = &self.cancel {
            if *q == input.query {
                token.cancel();
            }
        }
        Ok(out)
    }
}

pub(super) fn resolver(
    board: &'static PairBoard,
) -> impl Fn(&str) -> anyhow::Result<&'static dyn Scraper> {
    move |id| match id {
        "pair-board" => Ok(board as &'static dyn Scraper),
        other => Err(anyhow::anyhow!("Unknown board: {other}")),
    }
}

pub(super) fn pair(query: &str) -> BoardSearchInput {
    BoardSearchInput {
        query: query.to_string(),
        ..fake_input(10)
    }
}

pub(super) fn boards() -> Vec<String> {
    vec!["pair-board".to_string()]
}

pub(super) async fn run(
    engine: &ScraperEngine,
    board: &'static PairBoard,
    pairs: Vec<BoardSearchInput>,
    job_id: &str,
    on_progress: Option<Arc<dyn Fn(f32) + Send + Sync>>,
    on_item: Option<Arc<dyn Fn(JobPosting) + Send + Sync>>,
) -> anyhow::Result<PairsOutcome> {
    engine
        .scrape_pairs_with_resolver(
            &boards(),
            pairs,
            job_id.to_string(),
            on_progress,
            on_item,
            std::path::Path::new("."),
            resolver(board),
            None,
            None,
        )
        .await
}
