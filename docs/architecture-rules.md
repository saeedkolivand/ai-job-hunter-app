# Architecture Rules — Rust/Tauri Core

Last updated: 2026-12-10

> **Status:** enforceable rules (Phase 2), derived from the June 2026 architecture
> discovery analysis (now in git history) — the **actual** structure of
> `apps/desktop/src-tauri/`, not a generic Clean-Architecture template. These rules are
> machine-enforced by `apps/desktop/src-tauri/tests/architecture.rs`
> (`cargo test --test architecture`) plus `cargo fmt`/`clippy`/`deny`/`audit`/`machete`
> in CI. The prose principles live in `docs/PATTERNS.md` §13; this file is the formal,
> testable contract.

## The layer model

The crate has four layers. **Dependencies flow downward only** (a higher layer may use a
lower layer; a lower layer may never use a higher one). Layer = the first path segment of
a module under `src/`.

```
L3  Shell / IPC        commands, ipc_contracts, lib, app_menu, shell, main, updater, tray, deeplink, extension_bridge, notifications, events, crash_reporting
L2  Application        pipeline, cover_letter, autopilot, autopilot_scheduler,
                       autopilot_helpers, recommend, salary_research, sync, insights
L1  Domain             scraping, extraction, export, documents, jobs, postings, dedup,
                       conversations, credentials, job_preferences, contact_profile, portable_prefs, ai_generations,
                       discovered, company_contacts, posting_history, language_req, spend, applications, referrals, achievement_facts, profile_import, model, layout, measure,
                       validate, retrieval,
                       locale, theme, ai_provider
L0  Shared infra       error, observability, performance, db, data_store, net, platform, browser, limits, vector,
                       prompt_fence
```

> This list is the single source of truth and is duplicated verbatim as the `LAYER`
> table at the top of `tests/architecture.rs`. Adding a top-level module **requires**
> adding it to both, or the arch test fails with "unclassified module".

---

## Per-layer contract

### L0 — Shared infrastructure (`error`, `observability`, `performance`, `db`, `data_store`, `net`, `platform`, `browser`, `limits`, `vector`, `prompt_fence`)

- **Allowed deps:** other L0 modules only.
- **Forbidden deps:** L1, L2, L3. **No** `crate::commands`, `crate::scraping`, etc.
- **`prompt_fence`** (ADR-010 injection-fencing primitives — `fenced`/
  `FENCE_TAG_PATTERNS`/`neutralize_transcript_boundaries`/`JOB_CAP`/
  `RESUME_CAP`) relocated out of the L3 `agent` module in PR-5 step 1 so
  `pipeline`, `commands::ai_provider::structured`, and `extension_bridge` can
  all reach them without an upward import — `agent` itself was deleted
  entirely in PR-5 step 2. Genuinely dependency-free, no exceptions: `RESUME_CAP`
  used to re-export the GENERATED `ipc_contracts::agent_caps::AGENT_RESUME_TEXT_CAP`
  so the renderer's `improve_resume` entry point read the identical number —
  that entry point was deleted in PR-5 step 3, so the generator target and
  the `("prompt_fence", "ipc_contracts")` R7 exception it required were both
  removed in PR-5's review-fix round, and `RESUME_CAP` is a local literal now,
  same shape `JOB_CAP` already was.
- **Public API:** each module's `mod.rs`/file root. Use the named owner functions:
  `platform::config::data_dir()`, `net::http::shared()` / `build_client()`,
  `error::{AppError, AppResult}`, `observability::Span`, `db::open()`,
  `data_store::DataStore`. `limits` is the process-local anti-abuse limiter
  (in-memory rate/concurrency); it depends only on `error`.
- **Internal-only:** submodule helpers stay `pub(crate)` or private. `net::http`'s client
  builder internals are not re-exported.
- **Ownership:** these modules are the **sole owners** of their concern (see table below).
- **Documented exception (W-9):** `error` depends on `crate::extraction` for its
  `From<DomainError>` impl. Allowlisted; the alternative (moving the `From` impl into the
  domain module) is deferred. No new L0→L1 edges permitted.

### L1 — Domain (`scraping`, `extraction`, `export`, `documents`, …, `model`, `layout`, `measure`, `validate`, `locale`, `theme`)

- **Allowed deps:** L0 + sibling L1 modules (via their public `mod.rs` surface).
- **Forbidden deps:** L2, L3. **No Tauri** — no `tauri::`, `tauri_plugin_*`, `AppHandle`,
  `tauri::State`, `Manager`, `.emit(`, `#[tauri::command]`.
- **Public API:** the module root (`mod.rs`). Registry modules expose their list +
  trait: `scraping::boards::SCRAPERS` (`Scraper`). The rendering cluster (`export`/`model`/`layout`/`measure`/`theme`/
  `validate`/`locale`) is mutually cohesive (intra-L1; permitted).
- **Internal-only:** board/provider/parser impls are `pub(crate)`; only the registry +
  trait are public across modules.
- **DB access:** a domain module that persists state owns its [SQLite][sqlite] store **in its own
  module** (its `mod.rs` plus the sibling files split from it — the `R3_ALLOW` list in
  `tests/architecture.rs`) via [rusqlite][rusqlite] + `db::open()`. Logic/helper files must not touch SQL.
- **Documented exceptions (W-1, W-3):** see the allowlist tables below — provider
  reach-ups and Tauri `emit`/`AppHandle` usage that exist today are grandfathered with
  `TODO(arch)`; **no new instances allowed**.

### L2 — Application / orchestration (`pipeline`, `cover_letter`, `autopilot*`, `recommend`)

- **Allowed deps:** L0 + L1 + sibling L2.
- **Forbidden deps:** L3 (`crate::commands`, etc.). **No `#[tauri::command]`** (handlers
  belong in L3). Ad-hoc SQL and `reqwest::Client` construction are forbidden (compose
  domain stores + `net::http`). **Exception:** allowlisted application or domain store modules
  (e.g., `pipeline/cache`, `pipeline/runs`) may use `rusqlite::` directly; must use
  `db::open()` and implement `DataStore`.
- **Public API:** `pipeline` exposes `Stage`/`Pipeline`; orchestrators expose their
  run/schedule entry points.
- **Documented exceptions:** `pipeline`, `documents`-adjacent flows, and `cover_letter`
  use `AppHandle.emit()` for **streaming progress** to the renderer;
  `autopilot_scheduler` calls `crate::commands::autopilot::autopilot_run`;
  `pipeline`/`documents`/`postings` use `crate::commands::ai_provider` for
  embeddings/provider routing. All allowlisted with `TODO(arch)` (target: inject an
  emitter port + relocate `ai_provider`). `autopilot_helpers` reads the L0
  `prompt_fence` primitives (`fenced`/`JOB_CAP`/`RESUME_CAP`) directly and owns its
  own `AUTOPILOT_NOTE_SYSTEM` prompt for its headless AI-notes step — read-only
  string construction, no controller invoked; it resolves its `Completer`/`Limiter`
  from the L3 caller instead of reaching into `crate::commands` itself. (The
  `autopilot_helpers -> agent` exception this used to require is gone: PR-5 step 1
  moved the pure prompt primitives to `prompt_fence` and `AUTOPILOT_NOTE_SYSTEM`
  into `autopilot_helpers` itself.)

### L3 — Shell / IPC (`commands`, `ipc_contracts`, `lib`, `app_menu`, `shell`, `main`, `updater`, `tray`, `deeplink`, `extension_bridge`, `notifications`, `events`, `crash_reporting`)

- **Allowed deps:** anything below (L0/L1/L2).
- **Forbidden deps:** none structurally — but L3 must stay **thin**: command handlers
  route to domain/application code and own no business logic.
- **Public API:** `#[tauri::command]` functions registered in `shell/handler.rs`'s
  `generate_handler!` list. `ipc_contracts` holds the serde DTOs.
- **Sole authority for Tauri:** **only L3 may define `#[tauri::command]`** and freely use
  `AppHandle`/`State`/`Manager`/`emit`. Command-defining locations are limited to
  `commands/**`, `export/commands/**`, and `updater/mod.rs` (cohesive command surfaces).
- **Ownership:** `commands/data.rs` owns the backup/restore bundle; `lib.rs` owns the
  builder and plugin chain and delegates the `setup` hook (tray and store registration),
  the deep-link plumbing and the command registry to `shell`, and the native app menu to `app_menu`
  (`main.rs` is a thin launcher that calls `ajh_tauri::run()`, kept separate so the app is
  reachable from benches/integration tests).

---

## Module-ownership table (sole owners)

Extends `docs/PATTERNS.md` §13. No other module may reconstruct these:

| Concern                          | Sole owner                                                        | Use instead of rolling your own                                                 |
| -------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| env vars, data dir, FS paths     | `platform::config` (OS-process env: `platform::process`/`chrome`) | `platform::config::data_dir()`; never read app env elsewhere                    |
| HTTP client construction         | `net::http`                                                       | `net::http::shared()` / `build_client()` — never `reqwest::Client::new/builder` |
| timed trace spans                | `observability::Span`                                             | `Span::begin(..)` + `end`/`end_with`                                            |
| error types                      | `error::AppError`                                                 | return `AppResult<T>`; never `Result<_, String>` internally                     |
| SQLite handle + access           | `db` + per-domain stores (`R3_ALLOW`)                             | `db::open()` inside the domain store; no `rusqlite::` in logic/helper files     |
| AI provider routing + embeddings | `ai_provider` _(relocating out of `commands/`)_                   | `resolve(ProviderId)`, `embed_text`, `cosine`, `compare`                        |
| job board scrapers               | `scraping::boards`                                                | register in `SCRAPERS`                                                          |
| workflow orchestration           | `pipeline`                                                        | compose `Stage`/`Pipeline`                                                      |
| Tauri command surface            | `commands/**` (+ `export/commands`, `updater`)                    | put new commands in `commands/`, not in a domain module                         |

---

## Enforced rules (each is a `#[test]` or CI gate)

| ID         | Rule                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Enforcement                            | Current exceptions (allowlist)                                                                                                                                                                                                                                                                                                            |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **R1**     | `#[tauri::command]` only under `commands/**`, `export/commands/**`, `updater/mod.rs`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | arch test                              | none after W-2 fix (extraction’s command relocated)                                                                                                                                                                                                                                                                                       |
| **R2**     | No Tauri (`tauri::`/`tauri_plugin_*`/`AppHandle`/`.emit(`) in L0/L1/L2 (shell-role files such as `export/commands/**` are exempt, not debt)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | arch test                              | `platform/config`, `platform/accent_watcher` (holds AppHandle + emits `SYSTEM_ACCENT_CHANGED` from the WinRT callback), `pipeline`, `cover_letter/{mod,leakage,research}`, `documents`, `conversations`, `autopilot_helpers`, `autopilot_scheduler` — each `TODO(arch)`                                                                   |
| **R3**     | `rusqlite::` only in `db.rs`, `error.rs`, and the per-domain store modules (`R3_ALLOW` in `tests/architecture.rs`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | arch test                              | infrastructure (db, error); L1 domain stores; L2 application stores (pipeline/cache, pipeline/runs); external read (scraping/board_login/import). **Authoritative allowlist:** `R3_ALLOW` in tests/architecture.rs                                                                                                                        |
| **R4**     | `std::env::var` / `AJH_DATA_DIR` only in `platform/**`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | arch test                              | `commands/ai_provider/{cli_agent,ollama}` (provider env: `OLLAMA_HOST`, `<AGENT>_BIN`) — `TODO(arch)`                                                                                                                                                                                                                                     |
| **R5**     | `reqwest::Client::new/builder` only in `net/http.rs`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | arch test                              | none (clean)                                                                                                                                                                                                                                                                                                                              |
| **R6**     | `Result<_, String>` forbidden outside `error.rs` (non-test)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | arch test                              | none (clean)                                                                                                                                                                                                                                                                                                                              |
| **R7**     | No upward layer imports (L0→L1+, L1→L2+, L2→L3) via `crate::<mod>`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | arch test                              | `error→extraction` (W-9); `{pipeline,documents,postings,autopilot_scheduler}→commands` (W-1); `autopilot_helpers→events`, `platform→events` (accent watcher emits `SYSTEM_ACCENT_CHANGED` via the L3 events helper), `{pipeline,ai_config,scraping,company_contacts}→ipc_contracts` (generated cross-language consts) — each `TODO(arch)` |
| **R8**     | Every `.rs` file under `src/` (test files included) stays within `HARD_CAP_LOC`, counted as code lines (blank and comment lines excluded — see `code_loc` in tests/architecture.rs). A file already over the cap is ratcheted in the R8 baseline: it may shrink or be deleted, never grow. A new over-cap file has no entry and fails, so a split is the only way a baseline is rewritten (`R8_BLESS=1`, and only after a split actually happened)                                                                                                                                                                                                                                                                                                                                                                                                          | arch test (hard)                       | `HARD_CAP_LOC` in tests/architecture.rs; the ratchet is `tests/r8_baseline.txt` (`<loc>\t<rel>`, one line per over-cap file)                                                                                                                                                                                                              |
| **R8b**    | Tests live out of line in Rust's standard layout: the tests of `<stem>.rs` go in `<stem>/tests.rs`, declared with a plain `#[cfg(test)] mod tests;` (for `dir/mod.rs`, `dir/tests.rs`); a large suite becomes `<stem>/tests/<topic>.rs`. Neither an inline `#[cfg(test)] mod … { … }` body nor `#[path]` wiring. Split by responsibility (sub-modules), never arbitrary chunks                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | arch test                              | `tests/r8b_inline_tests_baseline.txt` — a listed file may keep its inline body or `#[path]` wiring until it is split; a listed file with neither left fails (remove it)                                                                                                                                                                   |
| **R9**     | `cargo fmt --all -- --check` clean                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | CI + `rustfmt.toml`                    | —                                                                                                                                                                                                                                                                                                                                         |
| **R10**    | `cargo clippy --all-targets --all-features -- -D warnings`, no blanket crate-level `#![allow]`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | CI + `clippy.toml` + scoped allows     | unavoidable lints use a **scoped** `#[allow]` + reason at the site                                                                                                                                                                                                                                                                        |
| **R11**    | `cargo deny check` (advisories, licenses, bans, sources)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | CI + `deny.toml`                       | documented `deny.toml` entries for transitive licenses                                                                                                                                                                                                                                                                                    |
| **R12**    | `cargo deny check` (advisories) on every PR + weekly sweep                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | CI                                     | RUSTSEC ignores listed in `deny.toml` only, if unfixable                                                                                                                                                                                                                                                                                  |
| **R13**    | No unused dependencies                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | CI (`cargo machete`)                   | `machete` ignore list if a dep is used only via macro/cfg                                                                                                                                                                                                                                                                                 |
| **R14**    | No lock held across `.await`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | `#![deny(clippy::await_holding_lock)]` | —                                                                                                                                                                                                                                                                                                                                         |
| **R15**    | No `.display()` inside a log/tracing macro call (leaks an absolute, username-bearing path into logs/diagnostics bundles). Matches both the qualified form (`log::warn!(`) and the bare one (`warn!(` after `use tracing::warn;`) — a `.display()` OUTSIDE a log/tracing macro, e.g. a user-facing `AppError` about the user's own file, is a different, legitimate case and is not scanned                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | arch test                              | none (clean)                                                                                                                                                                                                                                                                                                                              |
| **EGRESS** | Every outbound `scheme://host` literal in `src/**` (plus `tauri.conf.json`/`vite.config.mts`/`apps/extension/src/manifest.ts`) is declared in the `EGRESS` inventory (ADR-0005), and every declared host is still present in source; dynamic-host sites (`https://{host}`-shaped literals) and CSP/manifest bare-scheme-or-wildcard sources are checked too. **Not covered** (documented in the file header): a redirect hop past `net::http.rs`'s first-hop guard (blocks only private-IP literals, not hostname rebinding, over up to 10 hops); a _new_ scheme-less host const (invisible to the extractor until a human adds it to both `EGRESS` and `SCHEMELESS`); a runtime-configurable `format!("{base}/…")` host (env override, user-typed IMAP host, user-pasted URL); a real host nested inside a `#[cfg(test)]` mod the stripper fails to detect | arch test (`tests/egress.rs`)          | `SCHEMELESS`-flagged bare-literal hosts (Personio, Rippling, Greenhouse discovery, IMAP) — **Authoritative inventory:** `EGRESS`/`SCHEMELESS`/`DYNAMIC_SITES` in `tests/egress.rs`                                                                                                                                                        |

> **Allowlists are debt, not absolution.** Every `TODO(arch)` entry is a tracked exception
> that keeps the suite green **today** while making the rule block **new** violations.
> The test fails if an allowlisted file no longer needs its exception (so they can't rot).

> **TS/TSX counterpart of R8/R8b:** `AGENTS.md` rule 19, enforced by `scripts/check-ts-size.mjs` (ratchet baseline in `scripts/data/ts-size-baseline.txt`).

---

## How to extend the system (stays within the rules)

- **New job board** → 1 scraper module under `scraping/boards/` + 1 line in `SCRAPERS`.
  Compose `net::http`, `error`, `observability`, `platform::config`. No new Tauri, no new
  env reads.
- **New AI provider** → 1 client module under `ai_provider/` + 1 `ProviderId` arm + 1
  `resolve` arm. (Until relocated, that is `commands/ai_provider/`.)
- **New IPC command** → a `#[tauri::command]` in `commands/<namespace>.rs` that routes to
  domain/application code, registered in `shell/handler.rs`. Never put the command in the domain
  module itself.
- **New persistent store** → a domain module with its store in `mod.rs` using `db::open()`
  - [rusqlite][rusqlite], implementing `data_store::DataStore`; register it in `commands/data.rs`.
- **New cross-cutting concern** → add a single owner under L0 and route everyone through
  it; add a guard to `tests/architecture.rs`.

## Roadmap (deferred, not in this change)

1. **Relocate `ai_provider`** from `commands/` to a top-level L1/L0 module → deletes the
   shell↔domain cycle and clears most of R7's allowlist. **Seeded**: `src/ai_provider/`
   (L1) now exists and holds `SearchBackend`, the first pure value type moved out of
   `commands::ai_provider::search` (which re-exports it); the routing/credential logic
   (`resolve`, `embed_text`, `search_backend_for`, …) is still under `commands/`, pending
   the rest of this item.
2. **Inject an emitter port** so L1/L2 stream progress without `AppHandle` → clears R2's
   allowlist.
3. **Group the rendering cluster** under a `render/` parent (or document the cohesion as
   intentional) → addresses W-8.
4. **Split the god objects** (W-6), starting with `export/pdf_renderer` (1343 LOC).

[sqlite]: https://www.sqlite.org
[rusqlite]: https://github.com/rusqlite/rusqlite
