//! Operator log of the boards a run skipped or failed on.

use crate::observability::sanitize_reason;
use crate::scraping::BoardScrapeSummary;

/// Log any skipped or errored boards so operators can diagnose unexpected empty
/// runs. In watched mode a board with no matching star is surfaced by the engine
/// as a `needs-company` skip summary, so it is logged here too.
pub(super) fn log_unhealthy(summaries: &[BoardScrapeSummary]) {
    for s in summaries {
        if let Some(ref reason) = s.skipped {
            log::warn!(
                "[autopilot] board '{}' skipped (reason='{}')",
                s.board,
                reason
            );
        }
        if let Some(ref err) = s.error {
            log::warn!(
                "[autopilot] board '{}' failed (error='{}')",
                s.board,
                sanitize_reason(err)
            );
        }
    }
}
