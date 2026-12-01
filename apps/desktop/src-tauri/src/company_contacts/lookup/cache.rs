//! In-memory, per-key result cache with an in-flight guard: a repeat lookup
//! within the TTL (or one racing a running lookup for the same key) reuses the
//! result instead of re-crawling and re-spending a Hunter credit. Nothing here
//! persists; it dies with the process.

use std::collections::HashMap;
use std::future::Future;
use std::sync::{Arc, LazyLock, Mutex};
use std::time::{Duration, Instant};

use super::LookupResult;

const TTL: Duration = Duration::from_secs(10 * 60);
const MAX_ENTRIES: usize = 64;

pub(crate) struct Memo<V> {
    ttl: Duration,
    entries: Mutex<HashMap<String, (Instant, V)>>,
    flights: Mutex<HashMap<String, Arc<tokio::sync::Mutex<()>>>>,
}

impl<V: Clone> Memo<V> {
    pub(crate) fn new(ttl: Duration) -> Self {
        Self {
            ttl,
            entries: Mutex::default(),
            flights: Mutex::default(),
        }
    }

    fn fresh(&self, key: &str) -> Option<V> {
        let entries = self.entries.lock().unwrap_or_else(|p| p.into_inner());
        let (at, v) = entries.get(key)?;
        (at.elapsed() < self.ttl).then(|| v.clone())
    }

    fn store(&self, key: &str, v: V) {
        let mut entries = self.entries.lock().unwrap_or_else(|p| p.into_inner());
        entries.retain(|_, (at, _)| at.elapsed() < self.ttl);
        if entries.len() >= MAX_ENTRIES {
            let oldest = entries
                .iter()
                .min_by_key(|(_, (at, _))| *at)
                .map(|(k, _)| k.clone());
            if let Some(k) = oldest {
                entries.remove(&k);
            }
        }
        entries.insert(key.to_string(), (Instant::now(), v));
    }

    fn flight(&self, key: &str) -> Arc<tokio::sync::Mutex<()>> {
        let mut flights = self.flights.lock().unwrap_or_else(|p| p.into_inner());
        // Drop guards nobody holds any more (strong count 1 = only the map).
        flights.retain(|_, m| Arc::strong_count(m) > 1);
        flights.entry(key.to_string()).or_default().clone()
    }

    /// The cached value for `key`, else the result of `run` (stored when
    /// `cacheable`). A second caller for the same key waits for the first and
    /// then reads its cached result.
    pub(crate) async fn get_or_run<F, Fut>(&self, key: &str, cacheable: fn(&V) -> bool, run: F) -> V
    where
        F: FnOnce() -> Fut,
        Fut: Future<Output = V>,
    {
        if let Some(v) = self.fresh(key) {
            return v;
        }
        let flight = self.flight(key);
        let _held = flight.lock().await;
        if let Some(v) = self.fresh(key) {
            return v;
        }
        let v = run().await;
        if cacheable(&v) {
            self.store(key, v.clone());
        }
        v
    }
}

/// Lookups per registrable domain.
pub(crate) static LOOKUPS: LazyLock<Memo<LookupResult>> = LazyLock::new(|| Memo::new(TTL));

#[cfg(test)]
mod tests;
