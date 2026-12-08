# ADR-053 — Tiered keyword kernel over a bundled skills taxonomy

**Status:** Accepted

**Date:** 2026-12-08

**Deciders:** repo owner, contributor

## Context

Every non-stopword in a job posting counted as a keyword, so EEO/legal boilerplate diluted coverage:
a user saw 16% across hundreds of keywords, with the gap list sorted A→Z. A flat count says nothing
about which missing words matter (GitHub #1650).

## Decision

1. **Strip boilerplate before extraction.** Sections and phrases (EN + DE) are removed in
   `documents/keywords/boilerplate.rs`. It prefers under-stripping: a kept boilerplate word costs a
   little dilution, a stripped requirement hides a real gap.
2. **Classify against a bundled offline skills list.** Job keywords are looked up in the ESCO skills
   labels (EN + DE), plus curated tech and soft supplements and a generic-word denylist
   (`documents/keywords/skills.rs`, data and update notes in `documents/keywords/data/README.md`).
3. **Weight by tier.** Hard > soft > other (`SkillTier::weight`) with a capped repeat bonus
   (`repeat_factor`); coverage is the weighted share in `documents/keywords/tiered.rs`
   (`tiered_coverage`). Gaps are ordered by tier, then frequency.
4. **Other languages keep flat scoring** and make no relevance claim.
5. **Update path:** `scripts/build-esco-skills.mjs` regenerates the ESCO files.

## Alternatives rejected

- **Boilerplate-only fix.** Still flat: a missing "team player" weighs the same as a missing language.
- **LLM / embedding relevance.** Non-deterministic, needs a provider, not available offline.
- **User-maintained "My skills" list.** Inflates the score against what an ATS parses. Revisit on demand.

## Consequences

- The shared kernel (ADR-020) moves the Jobs page, Autopilot and Score tab together.
- Cached scores self-invalidate through the formula version (ADR-017): `MATCH_FORMULA_VERSION` in
  `commands/match_resume/score.rs` was bumped.
- The data adds roughly 2 MB to the binary (sizes in the data README).
- **Licence:** ESCO is used under Commission Decision 2011/833/EU. The attribution "This service uses
  the ESCO classification of the European Commission." is shown in Settings → About, and the
  bundled files are marked as a modified version (data README).
