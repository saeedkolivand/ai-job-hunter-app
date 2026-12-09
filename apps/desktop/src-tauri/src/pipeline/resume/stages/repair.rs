//! `repair` — up to [`Budget::max_repair_attempts`] rounds of section-scoped
//! correction, and the rules that keep it from making things worse.
//!
//! 1. **Criticals only.** Warnings are advice; regenerating a section to chase
//!    one spends a provider call to trade a stylistic nit for a fresh chance at
//!    a factual error.
//! 2. **Failing sections only**, spliced back in. A whole-document rewrite
//!    would re-roll the sections that were already correct.
//! 3. **A truncated section is a FAILED attempt**, not a smaller section —
//!    splicing one in deletes content silently (see
//!    [`sections::is_usable_replacement`]).
//! 4. **A worse round ⇒ revert and stop**, where "worse" is strictly more
//!    criticals, a role count that fell, a keyword-coverage drop past
//!    [`crate::validate::content::MIN_COVERAGE_DROP_POINTS`], a newly
//!    INTRODUCED absence, a GROWN `duplicate.bullet` count (always — see
//!    below), OR — only when the round did NOT also reduce the Critical
//!    count — a GROWN `consistency.skill_not_demonstrated` count. See
//!    [`judge::round_is_worse`] for the full rule and why the two
//!    cross-section codes are gated differently.
//! 5. **No error here fails the run.** One section's provider error is a FAILED
//!    ATTEMPT (the other sections still get their turn); the day's provider cap
//!    refusing a call is [`StoppedReason::Budgeted`], which keeps the progress
//!    already accumulated. A `?` on either used to throw away a document the
//!    run had already produced — the exact opposite of what every
//!    `StoppedReason` in this crate promises.
//! 6. **The run deadline is checked HERE**, between rounds and between
//!    per-section calls. `StageHooks::before` cannot bound this stage: it is
//!    the last one, so there is no later boundary, and it is the only stage
//!    that fans out (≤2 × 4 provider calls at up to `OLLAMA_COMPLETION_BASELINE`
//!    each — `Completer::complete` carries no effort to scale that by).
//!
//! Never cached: a repair reads a validator verdict, and a cached correction to
//! a document that no longer exists is the worst possible hit.

use std::future::Future;

use async_trait::async_trait;
use serde_json::json;

use crate::error::{AppError, AppResult};
use crate::pipeline::budget::StoppedReason;
use crate::pipeline::resume::prompts::{repair_system, repair_user};
use crate::pipeline::resume::types::{RoleFact, SectionKey};
use crate::pipeline::resume::{projects, QualityCtx, RunDeadline};
use crate::pipeline::{Completer, Stage};
use crate::validate::content::ContentReport;

use super::sections;
use super::validate::{counts, validate_documents};

mod judge;

pub(in crate::pipeline::resume::stages) use judge::issue_line;
pub(crate) use judge::{criticals_by_section, round_is_worse};

pub struct Repair;

/// This stage's name — also the override a per-section REGENERATE click routes
/// through when it takes the text-rewrite path, which is this stage's own
/// prompt and grounding. See `commands::resume_pipeline::resume_pipeline_regenerate_section`.
pub const NAME: &str = "repair";

/// Sections one round may regenerate.
///
/// The round's cost is one provider call per section, and the run deadline is
/// derived from exactly this number (`QUALITY_RUN_FIXED_SECS` counts
/// `max_repair_attempts × MAX_SECTIONS_PER_ROUND` calls at
/// `timeouts::OLLAMA_COMPLETION_BASELINE`), which is why
/// `quality_run_deadline_equals_the_inner_per_call_bounds` reads this constant
/// rather than a literal: raising it without raising the deadline fails that
/// test. Four is every section a quality-depth draft actually has that can
/// carry a factual Critical (summary, skills, experience, projects) — a bound,
/// not a target: a round almost always touches one.
pub const MAX_SECTIONS_PER_ROUND: usize = 4;

/// What ONE section-regeneration attempt did. Three outcomes, not two, because
/// the middle one costs a provider call and the last one does not — and
/// counting a call that was never made inflates the run's own metrics.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum SectionOutcome {
    /// The whole document, with the section replaced.
    Replaced(String),
    /// A call was made and its answer was unusable (truncated / heading-less).
    /// A FAILED attempt, never spliced.
    Unusable,
    /// The document has no such section — nothing was asked of any provider.
    Missing,
}

/// The facts a section's repair turn may see: facts belong to roles, so only an
/// Experience section gets any, and only those whose company the SOURCE's
/// Experience section (`section_text`) names, so a role the draft dropped keeps its facts.
pub(crate) fn section_facts(
    key: SectionKey,
    section_text: &str,
    facts: &[RoleFact],
) -> Vec<RoleFact> {
    match key {
        SectionKey::Experience(_) => facts
            .iter()
            .filter(|f| crate::achievement_facts::names_company(section_text, &f.company))
            .cloned()
            .collect(),
        _ => Vec::new(),
    }
}

/// The optional inputs of [`regenerate_one_section`]: the user's steer, the
/// reasoning effort, and the achievement facts for the roles the source holds.
#[derive(Clone, Copy, Default)]
pub struct RegenOpts<'a> {
    pub note: Option<&'a str>,
    pub effort: Option<&'a str>,
    pub achievements: &'a [RoleFact],
}

/// Regenerate ONE section against a list of issues and splice it back.
///
/// The shared primitive behind both the repair loop and the per-section
/// regenerate button, which is why it takes plain values and returns the whole
/// document rather than mutating a context.
///
/// Charges the per-provider daily ceiling itself: this goes through
/// `Completer::complete`, which records spend but does not charge (its other
/// callers charge at admission), and a repair round is exactly the fan-out that
/// must not sit outside the day's cap.
///
/// `document`'s OTHER sections also seed this call's sibling-context anchor
/// (`sections::context_anchor`, excluding the section being rewritten) — one
/// value that fixes the SAME blind spot for both callers routed through here:
/// the repair loop's per-section fan-out and the regenerate button's single
/// click, neither of which could otherwise see that a sibling section had
/// drifted into a different language, voice or tense.
pub async fn regenerate_one_section(
    completer: &Completer,
    source_resume: &str,
    target_language: &str,
    document: &str,
    key: SectionKey,
    issues: &[String],
    opts: RegenOpts<'_>,
) -> AppResult<SectionOutcome> {
    let RegenOpts {
        note,
        effort,
        achievements,
    } = opts;
    let split = sections::split(document);
    let Some(section) = sections::find(&split, key) else {
        return Ok(SectionOutcome::Missing);
    };
    let lines: Vec<&str> = document.lines().collect();
    let current = section.text(&lines);
    let section_facts = section_facts(
        key,
        &crate::achievement_facts::experience_text(source_resume),
        achievements,
    );
    // Trimmed HERE, once, so the gate below and `repair_user`'s own
    // `!context.trim().is_empty()` cannot disagree: a whitespace-only anchor
    // would otherwise have `repair_system` announce a `<document_context>`
    // block that `repair_user` then omits — a prompt pointing at absent
    // evidence. Both parts of the anchor are provably non-whitespace today, so
    // this closes an invariant that currently spans three files rather than a
    // reachable bug.
    let context = sections::context_anchor(&split, &lines, section.kind);
    let context = context.trim();

    completer.charge_daily()?;
    let replacement = completer
        .complete_with_effort(
            &repair_system(target_language, !context.is_empty()),
            &repair_user(
                source_resume,
                &current,
                issues,
                note,
                context,
                &section_facts,
            ),
            None,
            effort,
        )
        .await?;
    let replacement = replacement.trim();
    // Shape first (fence tag, heading, body, single section), THEN identity —
    // a replacement that names the wrong section is exactly as unusable as one
    // with no heading at all: neither gets spliced (finding #3, PRs
    // #969/#992's per-section fan-out). `sections::accepts` is the ONE gate,
    // shared with this function's own tests — see its doc.
    if !sections::accepts(replacement, section.kind) {
        return Ok(SectionOutcome::Unusable);
    }
    Ok(SectionOutcome::Replaced(sections::splice(
        document,
        section,
        replacement,
    )))
}

/// What one whole repair loop did — everything the ledger and the stage
/// artifact report, so the loop itself stays pure.
#[derive(Debug, Default, Clone, Copy, PartialEq, Eq)]
pub(crate) struct RepairStats {
    pub rounds: u32,
    pub reverted: bool,
    /// Calls that came back truncated/heading-less.
    pub truncated: u32,
    /// Calls that errored (not a budget refusal).
    pub failed: u32,
    /// Provider round-trips actually made.
    pub calls: u32,
    /// The day's provider ceiling refused a call mid-loop.
    pub budgeted: bool,
    /// The run's wall clock ran out mid-loop.
    pub timed_out: bool,
}

/// The whole repair loop, with the PROVIDER CALL injected.
///
/// Same seam shape, and the same reason, as
/// [`complete_json_with`](crate::pipeline::complete_json_with) and
/// `Completer::from_config`: a `Completer` is a concrete struct bound to an
/// `AppHandle`, this crate has no Tauri harness, and the loop's decisions —
/// revert-on-worse, per-section error policy, the deadline checks, worst-first
/// ordering — are exactly the ones that must be provable by a test rather than
/// by reading the code. `revalidate` is a seam too, but production and tests
/// both pass the REAL [`validate_documents`]: it needs no provider, and a
/// stubbed validator would let the loop's arithmetic pass against numbers no
/// validator would ever produce.
///
/// Only a `revalidate` failure is an `Err` — that is a `spawn_blocking` join
/// failure, i.e. the process, not the model.
///
/// `normalize` runs on the round's candidate AFTER the section splices and
/// BEFORE `revalidate` — the deterministic projects-normalization pass
/// (`pipeline::resume::projects::normalize_projects`) so the document the
/// validator grades is the one that is actually kept, and a repair round
/// "fixing" an unrelated Critical cannot leave a project link altered behind
/// it. `None` means no change, exactly like `normalize_projects`'s own
/// contract.
#[allow(clippy::too_many_arguments)]
pub(crate) async fn repair_loop<F, Fut, N, G, GFut>(
    mut draft: String,
    mut report: ContentReport,
    mut letter: Option<ContentReport>,
    max_rounds: u32,
    deadline: RunDeadline,
    mut regenerate: F,
    normalize: N,
    mut revalidate: G,
) -> AppResult<(String, ContentReport, Option<ContentReport>, RepairStats)>
where
    F: FnMut(SectionKey, String, Vec<String>) -> Fut,
    Fut: Future<Output = AppResult<SectionOutcome>>,
    N: Fn(&str) -> Option<String>,
    G: FnMut(String) -> GFut,
    GFut: Future<Output = AppResult<(ContentReport, Option<ContentReport>)>>,
{
    let mut stats = RepairStats::default();

    while stats.rounds < max_rounds {
        if deadline.passed() {
            stats.timed_out = true;
            break;
        }
        let grouped = criticals_by_section(&draft, &report);
        if grouped.is_empty() {
            break; // clean, or only document-wide criticals
        }

        let mut candidate = draft.clone();
        let mut changed = false;
        for (wire_key, issues) in grouped.iter().take(MAX_SECTIONS_PER_ROUND) {
            // Between calls, not just between rounds: four calls at up to
            // `OLLAMA_COMPLETION_BASELINE` each is 20 minutes a round-granular
            // check would not interrupt.
            if deadline.passed() {
                stats.timed_out = true;
                break;
            }
            let Some(key) = SectionKey::from_wire(wire_key) else {
                continue;
            };
            match regenerate(key, candidate.clone(), issues.clone()).await {
                Ok(SectionOutcome::Replaced(spliced)) => {
                    stats.calls += 1;
                    candidate = spliced;
                    changed = true;
                }
                Ok(SectionOutcome::Unusable) => {
                    stats.calls += 1;
                    stats.truncated += 1;
                }
                // No call was made, so nothing is counted — a metric that
                // reported a round-trip here would over-report every run whose
                // validator named a section the document does not have.
                Ok(SectionOutcome::Missing) => {}
                // The day's ceiling refused this call. Every later section
                // would be refused the same way, and the run keeps whatever it
                // has: that is what `Budgeted` means.
                Err(AppError::RateLimited(_)) => {
                    stats.budgeted = true;
                    break;
                }
                // One section's provider error is one failed attempt. The
                // remaining sections still get their turn; if they all fail,
                // `changed` stays false and the loop ends on its own.
                Err(_) => stats.failed += 1,
            }
        }
        stats.rounds += 1;
        if !changed {
            // Every section in this round came back unusable, errored, or was
            // refused. Another round would ask the same model the same
            // question.
            break;
        }

        // Deterministic and zero-cost: re-render the Projects section from the
        // source-seeded truth BEFORE the candidate is graded, so the report
        // `revalidate` returns describes the document that is actually kept.
        if let Some(normalized) = normalize(&candidate) {
            candidate = normalized;
        }

        let (candidate_report, candidate_letter) = revalidate(candidate.clone()).await?;
        let (_, after) = counts(&candidate_report);

        // Both REPORTS and both TEXTS: the second term of the rule asks whether
        // this round INTRODUCED an absence, and an absence is a property of a
        // report read against the document it describes.
        if round_is_worse(&report, &draft, &candidate_report, &candidate) {
            // Revert AND stop. Nothing has to be undone: `draft` was never
            // written — the round worked on a CLONE, and the clone is simply
            // dropped. That is what makes the revert total rather than a
            // partial rollback of whichever sections landed first.
            stats.reverted = true;
            break;
        }
        draft = candidate;
        report = candidate_report;
        letter = candidate_letter;
        // A round that ran out of time still KEEPS what it produced (it is not
        // worse, and it is validated) — the deadline ends the loop, it does not
        // discard the work.
        if stats.timed_out || stats.budgeted || after == 0 {
            break;
        }
    }

    Ok((draft, report, letter, stats))
}

#[async_trait]
impl<'a> Stage<QualityCtx<'a>> for Repair {
    fn name(&self) -> &'static str {
        NAME
    }

    async fn run(&self, ctx: &mut QualityCtx<'a>) -> AppResult<()> {
        let Some(report) = ctx.report.take() else {
            // validate did not run — nothing to repair against.
            ctx.ledger.record("repair", json!({ "rounds": 0 }));
            return Ok(());
        };

        // Copied out of `ctx` so the two closures below borrow neither it nor
        // each other: `QualityInput` is `Copy` and `completer` is a shared ref.
        let input = ctx.input;
        let completer = ctx.completer_for(NAME);
        // Mechanical stage: the user's effort, else the lowest tier.
        let effort = ctx.stage_effort(NAME);
        // Computed ONCE per run — every round's normalize call reads the same
        // seeds, exactly like `Draft::run`'s. The skip reason is discarded
        // here: only the draft-stage ledger reports it (rule 5).
        let (seeds, _seed_skip_reason) = projects::seed_projects_for_normalize(input.source_resume);
        // The `cover_letter` stage's own letter when it produced one, falling
        // back to the renderer-supplied validate-only text — see
        // `QualityCtx::letter_text`. Read BEFORE the closures below so neither
        // one borrows `ctx`, for the exact reason its own comment states.
        let letter_text = ctx.letter_text().to_string();

        let (draft, report, letter, stats) = repair_loop(
            std::mem::take(&mut ctx.draft),
            report,
            ctx.letter_report.take(),
            ctx.budget.max_repair_attempts as u32,
            ctx.deadline,
            |key, document, issues| async move {
                regenerate_one_section(
                    completer,
                    input.source_resume,
                    input.target_language,
                    &document,
                    key,
                    &issues,
                    RegenOpts {
                        note: None,
                        effort,
                        achievements: &input.facts.achievements,
                    },
                )
                .await
            },
            |candidate: &str| projects::normalize_projects(candidate, &seeds),
            |candidate| {
                validate_documents(
                    candidate,
                    input.facts.grounded_source(input.source_resume),
                    input.job_ad.to_string(),
                    input.top_requirements.to_vec(),
                    input.target_language.to_string(),
                    letter_text.clone(),
                )
            },
        )
        .await?;

        ctx.draft = draft;
        ctx.report = Some(report);
        ctx.letter_report = letter;

        // Ordered most-specific first: `RunLedger::stop` keeps the EARLIEST
        // reason, so a run already cancelled or already out of time upstream
        // keeps its own, and `MaxRepairs` never masks a stop that has a
        // remedy the user can act on.
        if stats.timed_out {
            ctx.ledger.stop(StoppedReason::RunTimeout);
        }
        if stats.budgeted {
            ctx.ledger.stop(StoppedReason::Budgeted);
        }
        // Still failing after the budget: the run keeps its best document but
        // must never present it as clean.
        if ctx.critical_count() > 0 {
            ctx.ledger.stop(StoppedReason::MaxRepairs);
        }
        for _ in 0..stats.calls {
            ctx.ledger.count_call(false);
        }
        ctx.ledger.note_repair(stats.rounds, stats.reverted);
        // Counts only (ADR-027).
        ctx.ledger.record(
            "repair",
            json!({
                "rounds": stats.rounds,
                "reverted": stats.reverted,
                "truncatedAttempts": stats.truncated,
                "failedAttempts": stats.failed,
                "budgeted": stats.budgeted,
                "timedOut": stats.timed_out,
                "criticalsRemaining": ctx.critical_count(),
            }),
        );
        Ok(())
    }
}
