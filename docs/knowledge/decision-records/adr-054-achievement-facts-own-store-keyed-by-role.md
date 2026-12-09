# ADR-054 — Achievement facts live in their own store, keyed by role, never written into résumé text

**Status:** Accepted

**Date:** 2026-12-08

**Deciders:** repo owner, contributor

## Context

Reviewer feedback on generated résumés asks for metric bullets ("what number shows this result?").
The app must never invent a number (`docs/AI_HONESTY.md`), so the only legitimate source is the
user. Those answers have to reach both generation paths, the AI Generate prompt built in
TypeScript and the staged Tailor pipeline in Rust, and survive navigation, backup and deletion (GitHub #1659).

## Decision

1. **A separate store, keyed by role.** An achievement fact is a user-supplied result tied to a role
   (company + job title), persisted in its own SQLite file by `AchievementFactStore`
   (`apps/desktop/src-tauri/src/achievement_facts/mod.rs`). Caps and cleaning are enforced there only;
   the Zod schema (`packages/shared/src/schemas/achievementFacts.ts`) mirrors them. The TS grounding mirror (`groundedSource`) and answer-saving from missing metrics land with part 2 (PR #1664).
2. **Fed as a fenced block to both paths (planned, PR #1664 part 2; not implemented in the store PR).** Relevant facts are picked by `filter_for_resume`, wrapped
   in the `<achievement_facts>` fence (registered in `prompt_fence.rs`; builder and rule in
   `packages/prompts/src/generate/resume/achievement-facts.ts` and `resume-rules.ts`), and used in the
   draft and repair prompts of the pipeline and in `buildResumePrompt`.
   The rule: use a fact only in the role it belongs to; never invent a number when none exists.
3. **Grounded per role for the validators (planned, PR #1664 part 2).** `ground_source` (`achievement_facts/ground.rs`, TS mirror
   `groundedSource`) inserts each fact into the source block of its own role, so a fact is evidence for
   that role only. The new block also needs an explicit "counts as grounded" carve-out in the
   source-only MUST rules.
4. **Backup and deletion coverage.** The store is a `DataStore` (backup export/import) and is registered
   in the privacy stores (`commands/privacy/stores.rs`). Export uses `try_export` with `omit_on_error`
   so a failed read leaves the section out instead of overwriting a backup with an empty list.
5. **Missing metrics** (answer-saving UI planned, PR #1664) flags bullets without a number after generation; each answer is saved as a fact.

## Alternatives rejected

- **Edit the imported résumé.** Corrupts the user's source text and ties the fact to one document.
- **Key by saved document.** AI Generate has no saved document; a role recurs across résumés.
- **Let the model invent metrics.** Violates the no-fabrication rule.

## Consequences

- **Company matching** is a whole-word, case-insensitive match with a minimum company length
  (`contains_word`, `MIN_COMPANY_CHARS`); the TS mirror is pinned against the same vectors.
- **Grounding scope differs by validator.** Résumé-wide checks accept any filtered fact; per-role checks
  only the facts of that role. A role whose header is not found is grounded nowhere.
- **User text is cleaned for later prompt injection:** control, line/paragraph separators and whitespace
  become a space and format chars are dropped, never deleted wholesale (`clean`).
- **Agent CLI** (ADR-038): list and save are reversible; remove is irreversible, proven by the fact's
  `company` (`extension_bridge/agent_cli/policy/rows_autopilot_and_notifications.rs`).
