# ADR-055 — A role is a marked base résumé; every job is scored against all of them and uses its best fit

**Status:** Accepted

**Date:** 2026-12-11

**Deciders:** repo owner, contributor

## Context

People apply for more than one kind of role (for example frontend and fullstack) with a different
résumé for each. The app knew one résumé per job search: a single default résumé, plus text pasted
into each autopilot. Scores, tailoring and applications could not say which role a job was matched
for (GitHub #1687). Terms are defined in `CONTEXT.md`: Base résumé, Default résumé, Best fit.

## Decision

1. **A role is a marked base résumé in the library.** No separate Role entity; the résumé's title
   names the role. The user marks base résumés explicitly; the migration marks the current default
   résumé so existing users start with one role (`documents/migrations.rs`).
2. **One definition of the base set**, in Rust: the marked documents, or the default résumé alone
   when none is marked. Nothing else re-derives it.
3. **Best fit.** A job is scored against every base résumé with the existing kernel
   (`commands/match_resume/score.rs::score_one`) and uses the highest scorer. Ties fall back to the
   default résumé, then the oldest.
4. **A manual pick sticks.** A per-job pick is stored beside the documents, keyed by the normalized
   job URL (`applications/job_url.rs::normalize_job_url`). Unmarking a résumé hides its picks and
   re-marking restores them; deleting it removes them; either way those jobs fall back to best fit meanwhile.
5. **Applications record their base résumé** (id plus a title snapshot, so a later rename or delete
   does not rewrite history). Regenerate keeps the run's base résumé; a new tailoring uses the
   job's current pick.
6. **Autopilot pasted `resumeText` is removed.** A one-shot, idempotent migration imports pasted
   text that matches no library document as a marked base résumé titled after the autopilot, then
   clears the field. Runs use best fit; the minimum match is met by matching ANY base résumé.
7. **UI:** one list per page with a role chip (title and score) and a role filter, not per-role
   tabs. The title is editable so it can name the role. No per-role Insights yet.
8. **No language grouping.** One base résumé per role; tailoring translates via Output language.

## Alternatives rejected

- **A separate Role entity** that résumés attach to: a second thing to keep in sync with the
  library for no extra capability.
- **Per-role tabs** on Jobs and Best matches: splits one ranked list and hides cross-role matches.
- **"The autopilot that found it decides the résumé":** frontend and fullstack postings overlap,
  so the same job would get a different résumé depending on which search surfaced it.
- **Per-language base résumés:** multiplies roles by languages; Output language already translates.
- **Keeping autopilot pasted text:** a second, unmanaged résumé source that bypasses the library,
  scores and backups.

## Consequences

- **N base résumés mean N scores per job.** The cache in `score_one` makes repeats free and the
  posting is embedded once, so cost grows with the base set, not with the number of views.
- **Sticky picks key on the normalized URL**, so tracking-link variants of one posting share a
  pick; the same job listed on two boards has two URLs and two picks.
- **Applications and generation runs gain a base-résumé reference**; old rows have none and read as
  best fit. Backup and sync carry the mark.
- **Autopilot found jobs carry their winning base résumé** so the apply handoff seeds the same
  one; the one-shot import must never re-run on boot.
- Delivered in three PRs: foundation (flag, resolver, pick store, applications), surfaces (chips,
  filter, pickers), autopilot.
