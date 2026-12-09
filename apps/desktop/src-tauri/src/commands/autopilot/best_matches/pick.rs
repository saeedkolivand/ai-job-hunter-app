//! Which member of a best-matches cluster speaks for it, and the degenerate-key guard.

use crate::autopilot::FoundJob;

/// A `canonical_job_key` degrades to the empty string or the bare separator
/// (`"\u{1}"`) when a record carries no url, title, or company at all (see
/// `canonical_job_key`'s own url-less fallback). Treating either as a real
/// identity would let ONE degenerate dismissed record veto EVERY other
/// equally-degenerate cluster — never a job the user actually asked to hide.
pub(super) fn is_degenerate_key(key: &str) -> bool {
    key.is_empty() || key == "\u{1}"
}

/// `rerank::by_rank`, but a member that qualifies AND carries real description text wins first
/// (#1497): a stale bare copy with an inflated score must not stand in for a posting whose
/// described copy independently qualifies. Scores stay as cached; this only picks which one speaks.
pub(super) fn by_representative(a: &FoundJob, b: &FoundJob) -> std::cmp::Ordering {
    let solid = |j: &FoundJob| {
        j.score.is_some_and(|s| super::qualifies(s, j.score_source))
            && !crate::documents::keywords::description_is_blank(j.description.as_deref())
    };
    // Block first (ADR-020: Combined before Keyword); the description preference is only
    // meaningful inside one block, never across.
    crate::commands::autopilot::rerank::score_block(a.score_source)
        .cmp(&crate::commands::autopilot::rerank::score_block(
            b.score_source,
        ))
        .then_with(|| solid(b).cmp(&solid(a)))
        .then_with(|| crate::commands::autopilot::rerank::by_rank(a, b))
}

/// Whether the cluster needs a language the user does not speak (#1682). An AI-sourced
/// answer on any member decides for the cluster, over detector results on other copies.
pub(super) fn requires_unspoken(jobs: &[&FoundJob], idxs: &[usize], speaks: &[String]) -> bool {
    let is_ai = |j: &FoundJob| {
        j.languages
            .as_ref()
            .is_some_and(|l| l.source == crate::language_req::LanguageSource::Ai)
    };
    let members = idxs.iter().map(|&i| jobs[i]);
    let ai = members.clone().any(is_ai);
    members
        .filter(|j| !ai || is_ai(j))
        .any(|j| !j.unspoken_required(speaks).is_empty())
}
