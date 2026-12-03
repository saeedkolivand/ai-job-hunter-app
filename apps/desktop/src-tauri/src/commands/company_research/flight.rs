//! Single-flight per company: a second concurrent `company_research_run` for the
//! same company would double the crawl, the AI spend and the third-party requests,
//! so it is refused while the first is running.

use std::collections::HashSet;
use std::sync::{LazyLock, Mutex};

use crate::error::{AppError, AppResult};

static RUNNING: LazyLock<Mutex<HashSet<i64>>> = LazyLock::new(Mutex::default);

/// Held for the duration of one run; dropping it (also on error, panic or the
/// command future being cancelled) frees the company.
pub(super) struct Flight(i64);

pub(super) fn enter(company_id: i64) -> AppResult<Flight> {
    let mut running = RUNNING.lock().unwrap_or_else(|e| e.into_inner());
    if !running.insert(company_id) {
        return Err(AppError::Validation(
            "Research for this company is already running".into(),
        ));
    }
    Ok(Flight(company_id))
}

impl Drop for Flight {
    fn drop(&mut self) {
        RUNNING
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .remove(&self.0);
    }
}

#[cfg(test)]
mod tests;
