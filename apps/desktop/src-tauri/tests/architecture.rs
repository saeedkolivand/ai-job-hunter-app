//! Architecture boundary tests — the machine-enforced contract for the Rust core.
//!
//! Derived from the June 2026 architecture discovery analysis (in git history) and codified in
//! `docs/architecture-rules.md` (the layer model + rule IDs R1–R8). This is a
//! **standalone integration test**: it uses only `std` and scans the source tree
//! under `CARGO_MANIFEST_DIR/src` as TEXT, deliberately without linking the crate —
//! a rule about which module may import which cannot be checked from inside a
//! build that has already resolved those imports. (`tests/eval.rs` does the
//! opposite and links `ajh_tauri`, because it runs the validators.) The crate is a
//! thin binary (`main.rs`) over a library (`lib.rs`, which holds the app + the
//! Tauri builder); both are L3 shell.
//!
//! Each rule has an explicit allowlist of *current* exceptions so the suite is green
//! today while blocking **new** violations (drift prevention). Allowlists are debt,
//! not absolution: an allowlisted file that no longer trips its rule makes the
//! corresponding `*_allowlist_has_no_dead_entries` check fail, so they cannot rot.
//!
//! Run: `cargo test --test architecture`.

use std::collections::{BTreeMap, BTreeSet};
use std::fs;
use std::path::{Path, PathBuf};

// ── Layer model (single source of truth; mirrors docs/architecture-rules.md) ────────
// L0 = shared infra, L1 = domain, L2 = application, L3 = shell/IPC. Dependencies flow
// downward only (higher layer may use lower; never the reverse).
const L0: &[&str] = &[
    "error",
    "observability",
    "performance",
    "db",
    "data_store",
    "net",
    "platform",
    // Process-local anti-abuse limiter (in-memory rate/concurrency); depends only on `error`.
    "limits",
    // Pure vector math (cosine similarity), shared by `commands::ai_provider`
    // (embedding compare) and `scraping::cluster` (cross-board dedup) so the L1
    // cluster module reuses it without an upward import (R7). Depends on nothing.
    "vector",
    // ADR-010 prompt-injection fencing primitives (`fenced`/`FENCE_TAG_PATTERNS`/
    // `neutralize_transcript_boundaries`/`JOB_CAP`/`RESUME_CAP`) — PR-5 step 1
    // relocated them out of the L3 `agent` module (dependency-free string
    // transforms, no Tauri) so `pipeline`, `commands::ai_provider::structured`,
    // `extension_bridge`, `autopilot_helpers` and `agent` itself can all reach
    // them downward. This is what clears the `pipeline -> agent` and
    // `autopilot_helpers -> agent` R7_ALLOW exceptions below.
    "prompt_fence",
];
const L1: &[&str] = &[
    "scraping",
    "extraction",
    "export",
    "documents",
    "jobs",
    "postings",
    // Cross-board dedup verdict store (ADR-029): a per-domain SQLite store of
    // user "not a duplicate" pair tombstones. Tauri-free; imports only db/error/
    // data_store (L0), same posture as the other L1 stores.
    "dedup",
    // Passively-harvested ATS company slug store (ADR-030): a per-domain SQLite
    // store of discovered `(ats, slug)` refs + watched-company stars. Tauri-free
    // (its `harvest_ats_refs` seam is AppHandle-free — the L3 command handlers
    // resolve the store via `try_state` and pass it in), same posture as `dedup`
    // and the other L1 stores.
    "discovered",
    // Saved company contacts (nearby-companies search): a per-domain SQLite
    // store of third-party contacts the user kept, plus the on-demand contact
    // lookup (`lookup/`). Tauri-free; the L3 command handlers resolve the store.
    "company_contacts",
    // Posting history (ghost-job signals): a per-domain SQLite store of
    // first/last-seen observations per company+title key. Tauri-free; imports
    // `scraping::cluster::normalize` for the key, like `dedup` does for pairs.
    "posting_history",
    // Required-language detector (#1682): pure phrase detection over posting text,
    // plus the `languages` item helpers; imports only `scraping::JobPosting`.
    "language_req",
    "credentials",
    "job_preferences",
    "contact_profile",
    // Allowlisted settings that sync across devices (#1433): a single-row
    // SQLite store like `contact_profile`; Tauri-free, no domain imports.
    "portable_prefs",
    "ai_generations",
    "applications",
    "referrals",
    // Per-role résumé facts the user supplied; a per-domain SQLite store like
    // `referrals` (Tauri-free; imports only db/error/data_store).
    "achievement_facts",
    "profile_import",
    "model",
    "layout",
    "measure",
    "validate",
    "locale",
    "theme",
    // AI-spend visibility store (real per-call token usage + estimated cost).
    // Same layer as ai_generations: a per-domain SQLite store, Tauri-free.
    "spend",
    // Backend-owned active AI provider store (task #16): the single source of
    // truth for generation routing. A per-domain SQLite store, Tauri-free.
    "ai_config",
    // Email-confirmation watching (task #23): the account/dedupe SQLite store
    // + the IMAP connector + the pure parser/matcher/poller (PR B). Stays
    // Tauri-free — non-test code here imports only db/error (L0) + itself
    // (the command layer, L3, is the one that reaches credentials). PR B's
    // decision on the poller's own upward reach into
    // `commands::notifications::push_and_notify`: a SEPARATE L2 module
    // (`email_watch_scheduler`, mirroring the `autopilot`/`autopilot_scheduler`
    // split) owns that exception — see its R7_ALLOW entry below — rather than
    // growing an R7_ALLOW on this L1 store.
    "email_watch",
    // Seed of the roadmap's "relocate ai_provider out of commands/" item: ONE
    // pure value type (`SearchBackend`) shared by two L2 siblings (`pipeline`,
    // `cover_letter`), split out here specifically because it has zero Tauri/
    // credential-reading logic — that stays L3 (`commands::ai_provider`),
    // which re-exports this type so its existing consumers are unaffected.
    "ai_provider",
    // Hybrid postings search (lexical FTS5 + dense cosine + RRF fusion + a
    // rerank PORT). Pure ranking algorithms only — no Tauri, no persisted
    // store, no `EmbeddingVector`/`Completer` — implemented against whatever
    // corpus/vectors `commands::hybrid_search` (L3) hands it, exactly like
    // `pipeline::Stage`/`StageHooks` is a port implemented one layer up.
    "retrieval",
];
const L2: &[&str] = &[
    "pipeline",
    "cover_letter",
    "salary_research",
    "autopilot",
    "autopilot_scheduler",
    "autopilot_helpers",
    "recommend",
    // Outcome insights + volume nudge: pure derived-on-read math over the
    // `applications` / `ai_generations` rows (ADR-042); the L3 command hands it rows.
    "insights",
    // Email-watch background poller (task #23, PR B) — mirrors the
    // `autopilot`/`autopilot_scheduler` split: the L1 `email_watch` store/
    // connector/parser/matcher/poller stay Tauri-free, and this is the one
    // module in the family that spawns from setup and reaches up into
    // `commands::notifications::push_and_notify`.
    "email_watch_scheduler",
    // Follow-up reminder sweep — same split for the same reason: the L1
    // `applications` aggregate owns the data (`follow_up_candidates` /
    // `mark_next_action_notified`) and stays Tauri-free, while this module
    // spawns from setup and pushes the notification.
    "reminder_scheduler",
    // Optional self-hosted sync (ADR-051): orchestrates the per-record
    // `SyncSection` impls of L1 and L2 stores, so it sits above them.
    "sync",
    // Its background loop — same split as `email_watch_scheduler`: `sync`
    // stays Tauri-free, and this module resolves the stores from app state
    // and spawns from setup.
    "sync_scheduler",
];
const L3: &[&str] = &[
    "commands",
    "ipc_contracts",
    // Centralized Tauri-event emit layer (one helper + generated channel consts).
    "events",
    "main", // thin binary launcher
    "lib",  // shell entry point: holds the Tauri builder (`run()`); `main` just calls it
    // `src/tests.rs`: the unit tests of `lib.rs` itself (its argv predicates), which a plain
    // `#[cfg(test)] mod tests;` in the crate root resolves to. Test-only, same layer as `lib`.
    "tests",
    // The native app menu (build + click handler) — split out of `lib.rs` (R8 relief, PR4).
    // Shell-role for the same reason `lib`/`tray` are: it builds a `tauri::menu::Menu` and
    // dispatches through `tray::dispatch_menu`, never reached from a lower layer.
    "app_menu",
    // The shell wiring split out of `lib.rs` (R8, issue #1280): the `setup` hook with its
    // managed state, the deep-link plumbing, the panic hook and the IPC command registry.
    // Same layer as `lib` for the same reason — it assembles the app (stores, schedulers,
    // every `#[tauri::command]`) and is never reached from below.
    "shell",
    "updater",
    "tray",
    "deeplink",
    // Loopback WS bridge for the browser extension. Shell-role: holds an
    // AppHandle, emits Tauri events, and reaches down into L1 (applications,
    // scraping) — never the reverse.
    "extension_bridge",
    // Persisted notification store (Notification Center, Phase 1). Shell-role:
    // its `manage` holds a `tauri::App` to register managed state + the
    // factory-reset hook, exactly like `extension_bridge`. The store body itself
    // is pure data + disk (AppHandle-free); push orchestration is Phase 4.
    "notifications",
    // Crash reporting (ADR-0020). Shell-role for two reasons: it is constructed
    // by `lib::run()` before the Tauri builder exists (the minidump supervisor
    // forks there), and it reaches DOWN into `commands::support::redact_lines` to
    // reuse the diagnostics redactor rather than growing a second, weaker one —
    // never the reverse. Its consent state is a plain file precisely because no
    // store or WebView exists that early.
    "crash_reporting",
    // The agentic controller foundation (Phase 1) that used to live here —
    // `agent` — was deleted in its entirety (PR-5 step 2): the "prep this
    // application" flow, the human-in-the-loop confirm gate, and the
    // tool-calling loop it drove. See `prompt_fence` (L0) for what survived
    // the deletion.
];

fn layer_of(module: &str) -> Option<u8> {
    if L0.contains(&module) {
        Some(0)
    } else if L1.contains(&module) {
        Some(1)
    } else if L2.contains(&module) {
        Some(2)
    } else if L3.contains(&module) {
        Some(3)
    } else {
        None
    }
}

// ── Source-tree access ──────────────────────────────────────────────────────────────

struct RsFile {
    /// Path relative to `src/`, always forward-slashed (e.g. `cover_letter/mod.rs`).
    rel: String,
    /// First path segment (= top-level module), or the file stem for crate-root files.
    module: String,
    content: String,
    is_test: bool,
}

fn src_root() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("src")
}

fn collect(dir: &Path, root: &Path, out: &mut Vec<RsFile>) {
    let entries = match fs::read_dir(dir) {
        Ok(e) => e,
        Err(_) => return,
    };
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_dir() {
            collect(&path, root, out);
        } else if path.extension().and_then(|s| s.to_str()) == Some("rs") {
            let rel = path
                .strip_prefix(root)
                .unwrap()
                .to_string_lossy()
                .replace('\\', "/");
            let module = match rel.split_once('/') {
                Some((head, _)) => head.to_string(),
                None => rel.trim_end_matches(".rs").to_string(),
            };
            // `<stem>/tests.rs`, or a topic file under `<stem>/tests/` (R8b layout)
            let is_test =
                rel.ends_with("test.rs") || rel.ends_with("tests.rs") || rel.contains("/tests/");
            let content = fs::read_to_string(&path).unwrap_or_default();
            out.push(RsFile {
                rel,
                module,
                content,
                is_test,
            });
        }
    }
}

fn sources() -> Vec<RsFile> {
    let root = src_root();
    let mut out = Vec::new();
    collect(&root, &root, &mut out);
    assert!(
        !out.is_empty(),
        "no .rs files found under {}",
        root.display()
    );
    out
}

/// True for lines that are purely a comment (`//`, `///`, `//!`, block-comment body).
/// Scans operate on real code so doc comments mentioning `tauri::`/`crate::…` for
/// explanation never trigger a false violation.
fn is_comment_line(line: &str) -> bool {
    let t = line.trim_start();
    t.starts_with("//") || t.starts_with('*') || t.starts_with("/*")
}

/// Code-line count for R8: every line that is neither blank nor comment-only
/// (`is_comment_line`). Blank and comment lines are free under the LOC cap.
fn code_loc(content: &str) -> usize {
    content
        .lines()
        .filter(|l| !l.trim().is_empty() && !is_comment_line(l))
        .count()
}

/// First-segment idents from `crate::<ident>` references (covers `use` + inline paths),
/// ignoring comment lines.
fn crate_refs(content: &str) -> BTreeSet<String> {
    let mut refs = BTreeSet::new();
    for line in content.lines().filter(|l| !is_comment_line(l)) {
        let mut rest = line;
        while let Some(pos) = rest.find("crate::") {
            rest = &rest[pos + "crate::".len()..];
            let seg: String = rest
                .chars()
                .take_while(|c| c.is_alphanumeric() || *c == '_')
                .collect();
            if !seg.is_empty() {
                refs.insert(seg);
            }
        }
    }
    refs
}

/// Report a rule failure listing every offending file (with the first matching line).
fn fail_if_any(rule: &str, desc: &str, violations: &[(String, usize, String)]) {
    if violations.is_empty() {
        return;
    }
    let mut msg = format!("\n{rule} FAILED — {desc}\n");
    for (rel, line, text) in violations {
        msg.push_str(&format!("  src/{rel}:{line}  {}\n", text.trim()));
    }
    msg.push_str(&format!(
        "\nSee docs/architecture-rules.md ({rule}). If this is a deliberate, \n"
    ));
    msg.push_str(
        "documented exception, add it to the rule's allowlist in tests/architecture.rs.\n",
    );
    panic!("{msg}");
}

/// First real-code line (1-indexed) in `content` containing any of `needles`.
/// Comment lines are skipped (see `is_comment_line`).
fn first_hit(content: &str, needles: &[&str]) -> Option<(usize, String)> {
    for (i, line) in content.lines().enumerate() {
        if !is_comment_line(line) && needles.iter().any(|n| line.contains(n)) {
            return Some((i + 1, line.to_string()));
        }
    }
    None
}

// ── Meta: every module must be classified ───────────────────────────────────────────

#[test]
fn every_module_is_classified() {
    let mut unknown: Vec<String> = sources()
        .iter()
        .filter(|f| layer_of(&f.module).is_none())
        .map(|f| format!("{} (from src/{})", f.module, f.rel))
        .collect();
    unknown.sort();
    unknown.dedup();
    assert!(
        unknown.is_empty(),
        "Unclassified top-level module(s): {unknown:?}\n\
         Add each to L0/L1/L2/L3 in tests/architecture.rs AND docs/architecture-rules.md."
    );
}

// ── R1: `#[tauri::command]` only in the shell command surfaces ───────────────────────

fn is_command_surface(rel: &str) -> bool {
    rel.starts_with("commands/") || rel.starts_with("export/commands/") || rel == "updater/mod.rs"
}

#[test]
fn r1_tauri_command_only_in_command_surfaces() {
    let v: Vec<_> = sources()
        .iter()
        .filter(|f| !f.is_test && !is_command_surface(&f.rel))
        .filter_map(|f| {
            first_hit(&f.content, &["#[tauri::command]"]).map(|(l, t)| (f.rel.clone(), l, t))
        })
        .collect();
    fail_if_any(
        "R1",
        "`#[tauri::command]` may only live in commands/**, export/commands/**, or updater/mod.rs",
        &v,
    );
}

// ── R2: no Tauri coupling in L0/L1/L2 (shell-role files exempt) ───────────────────────
// Debt allowlist: modules that currently use `emit`/`AppHandle` for progress streaming
// or resource resolution. Target: inject an emitter/resource port (TODO(arch)).
const R2_ALLOW: &[&str] = &[
    "autopilot_helpers/mod.rs",
    "autopilot_scheduler.rs",
    // Email-watch scheduler (L2, task #23 PR B) — needs `tauri::AppHandle`/
    // `async_runtime::spawn` to run its own background loop, exactly like
    // `autopilot_scheduler.rs` above.
    "email_watch_scheduler.rs",
    // Follow-up reminder sweep (L2) — same shape and same reason as the two
    // schedulers above: `tauri::AppHandle` + `async_runtime::spawn` for its own
    // background loop. Its decision logic (`should_notify`/`due_follow_ups`) is
    // pure and AppHandle-free.
    "reminder_scheduler.rs",
    // Self-hosted sync loop (L2, ADR-051) — same shape and reason as the
    // schedulers above: `tauri::AppHandle` + `async_runtime::spawn`, plus
    // resolving every bundle store from app state for one run.
    "sync_scheduler.rs",
    "cover_letter/research/mod.rs",
    // The `tauri::async_runtime::spawn_blocking` async variants of the hot match
    // path, split out of documents/mod.rs (R8 LOC cap) — the entry moved with them.
    "documents/async_ops.rs",
    // Split out of documents/mod.rs (R8 LOC cap) — same AppHandle-for-the-
    // provider-layer shape as the parent store, not a new exception.
    "documents/embedding.rs",
    // Split out of pipeline/mod.rs (R8 LOC cap): `Completer`'s construction/
    // accounting/research methods (completer.rs) and its actual provider-call
    // methods (completion.rs) both need the `AppHandle` to reach managed state
    // and stream through the centralized provider layer — same shape as the
    // parent module, not a new exception.
    "pipeline/completer.rs",
    "pipeline/completion.rs",
    "platform/config.rs", // sole owner: resolves the data dir from the AppHandle at bootstrap
    "platform/accent_watcher.rs", // Windows live-accent watcher: holds the AppHandle + emits SYSTEM_ACCENT_CHANGED from the WinRT ColorValuesChanged callback (bootstrap shell-reach, like platform/config.rs). TODO(arch): inject an emitter port.
    "platform/webview_recovery.rs", // Main-window crash reload (#1578): installs a handler on the `tauri::WebviewWindow` at setup (bootstrap shell-reach, like accent_watcher.rs); its crash-loop guard is pure.
];

const TAURI_MARKERS: &[&str] = &["tauri::", "tauri_plugin", "AppHandle", ".emit("];

fn r2_in_scope(f: &RsFile) -> bool {
    // Skip tests, the shell layer (L3), and the export command surface (shell-role code
    // physically nested under the L1 `export/` tree).
    !f.is_test && layer_of(&f.module) != Some(3) && !f.rel.starts_with("export/commands/")
}

#[test]
fn r2_no_tauri_in_lower_layers() {
    let v: Vec<_> = sources()
        .iter()
        .filter(|f| r2_in_scope(f) && !R2_ALLOW.contains(&f.rel.as_str()))
        .filter_map(|f| first_hit(&f.content, TAURI_MARKERS).map(|(l, t)| (f.rel.clone(), l, t)))
        .collect();
    fail_if_any(
        "R2",
        "Tauri types (tauri::/AppHandle/.emit) must not appear below the shell layer",
        &v,
    );
}

#[test]
fn r2_allowlist_has_no_dead_entries() {
    let files = sources();
    let mut stale = Vec::new();
    for &rel in R2_ALLOW {
        let still_needed = files
            .iter()
            .find(|f| f.rel == rel)
            .map(|f| first_hit(&f.content, TAURI_MARKERS).is_some())
            .unwrap_or(false);
        if !still_needed {
            stale.push(rel);
        }
    }
    assert!(
        stale.is_empty(),
        "R2 allowlist entries no longer needed (remove them): {stale:?}"
    );
}

// ── R3: `rusqlite::` only in the DB handle + per-domain stores ───────────────────────
const R3_ALLOW: &[&str] = &[
    "db.rs",    // sole owner of the SQLite handle
    "error.rs", // From<rusqlite::Error> conversion
    "ai_generations/mod.rs",
    // Same store, split only to stay under R8's LOC cap: `migrations.rs` (the
    // `ai_generations.db` schema list, incl. the mojibake-repair body), `rows.rs`
    // (the column projection, the row mapping and the one whole-record `INSERT`
    // that `insert` and `import` both used to carry a copy of), `reads.rs` (the
    // lookups) and `writes.rs` (the inserts, updates and deletes). Every statement
    // moved from `ai_generations/mod.rs` and still runs on the SAME
    // `AiGenerationStore` connection — persistence stays entirely inside the
    // `ai_generations` domain store.
    "ai_generations/migrations.rs",
    "ai_generations/reads.rs",
    "ai_generations/rows.rs",
    "ai_generations/writes.rs",
    "spend/mod.rs",
    "applications/mod.rs",
    // Same store, split only to stay under R8's LOC cap: the row mapping and
    // connection-scoped row primitives (`rows.rs`), the upsert/status/patch/delete
    // writes (`writes.rs`), the two answer-list merges (`answers.rs`) and the
    // boot-time generation link (`orphan_link.rs` — like the backfill in
    // `migrations.rs` it opens a SECOND connection onto the sibling
    // `ai_generations.db`, the lookup-only twin of that backfill). Every statement
    // moved verbatim from `applications/mod.rs` and runs on the SAME
    // `ApplicationStore` connection — persistence stays entirely inside the
    // `applications` domain store.
    "applications/answers.rs",
    "applications/orphan_link.rs",
    "applications/rows.rs",
    "applications/writes.rs",
    // Same store, split only to stay under R8's LOC cap: the follow-up reminder
    // read + its atomic claim. Persistence still lives entirely inside the
    // `applications` domain store — see applications::reminders.
    "applications/reminders.rs",
    // Same store, same reason: the legacy `ai_generations` backfill + its
    // durable one-shot marker (own doc on `ApplicationStore::
    // backfill_from_generations`). The marker itself lives on the
    // applications connection; the backfill (and its restore-specific
    // cousin, `relink_legacy_generations_after_restore`) additionally opens
    // a SECOND connection onto the sibling `ai_generations.db` to read and
    // link its rows — exactly as `link_orphaned_generations` does. Still one
    // domain store's persistence, just spanning the two connections that
    // store's own job requires.
    "applications/migrations.rs",
    // Same store, split only to stay under R8's LOC cap (v2 slice 2 pushed
    // `applications/mod.rs` over the hard cap): the `status_events`
    // read/write slice (`events`, `transition_status_if[_sourced]`,
    // `accept_status_event`, `reject_status_event`,
    // `append_event_conn`). Persistence still lives entirely inside the
    // `applications` domain store, on the SAME connection — see
    // applications::status_events.
    "applications/status_events.rs",
    // Same store, same table: the `applicationStatusEvents` backup section
    // (`ApplicationStatusEvents`) reads and replaces `status_events` on the
    // SAME `ApplicationStore` connection — persistence stays entirely inside
    // the `applications` domain store, see applications::status_events_backup.
    "applications/status_events_backup.rs",
    // The per-record surface of the optional self-hosted sync (ADR-051,
    // `data_store::SyncSection`): each file upserts or deletes ONE record of
    // its own store, on that store's SAME connection and inside its own
    // transaction — the backup import's row write, one row at a time.
    // Persistence stays entirely inside each domain store.
    "ai_generations/sync_section.rs",
    "applications/status_events_sync.rs",
    "dedup/sync_section.rs",
    "company_contacts/sync_section.rs",
    "discovered/sync_section.rs",
    "posting_history/sync_section.rs",
    "documents/sync_section.rs",
    "pipeline/runs/sync_section.rs",
    "referrals/sync_section.rs",
    "spend/sync_section.rs",
    // The sync engine's own machine-local bookkeeping store (`sync_state.db`):
    // device id, cursors, baselines and held envelopes. Not a user-data store;
    // see sync::state.
    "sync/state.rs",
    "documents/mod.rs",
    // Same store, split only to stay under R8's LOC cap (the derived caches and
    // the schema moved out of `documents/mod.rs`): `caches.rs` (posting_vectors +
    // match_scores + their prune), `vectors.rs` (document vectors + the active
    // embedding config) and `migrations.rs` (`DocumentStore::MIGRATIONS`). Every
    // statement moved verbatim and still runs on the SAME `DocumentStore`
    // connection — persistence stays entirely inside the `documents` domain store.
    "documents/caches.rs",
    "documents/migrations.rs",
    "documents/vectors.rs",
    // Base résumés + the per-job pick table (ADR-055): `DocumentStore` methods on the same
    // `documents.db` connection, split out of `mod.rs` (R8 LOC cap).
    "documents/base.rs",
    // Same store, split only to stay under R8's LOC cap: the
    // `repair_pre_pdf_text_string_mojibake` migration body. Persistence
    // still lives entirely inside the `documents` domain store.
    "documents/mojibake_repair.rs",
    // Same store, same reason: the connection-bound SQL of the hot match path,
    // split out so `documents/mod.rs` stays under R8's LOC cap. Every query it
    // holds was moved verbatim from that file.
    "documents/sql.rs",
    // Same store, same reason: the help-corpus vector cache
    // (`commands::help`'s dense arm). Runs on the SAME `DocumentStore`
    // connection, created by the same `DocumentStore::MIGRATIONS` list — a
    // slice of that store's persistence, not a second store.
    "documents/help_vectors.rs",
    "job_preferences/mod.rs",
    // Same store, split only to stay under R8's LOC cap: the persistence half of
    // the old `contact_profile/mod.rs` (the single-row table, its migration and
    // the `DataStore` surface) moved verbatim; the header/classify/conflict logic
    // that stayed behind holds no SQL.
    "contact_profile/store.rs",
    // The persistence half of `portable_prefs` (single-row table + sync section);
    // the allowlist and merge rules in `mod.rs` hold no SQL.
    "portable_prefs/store.rs",
    "ai_config/mod.rs",
    // Same store, split for COHESION rather than for the LOC cap (unlike the
    // `documents`/`applications` splits above — `ai_config/mod.rs` has ample
    // room): the per-stage override table's SQL, its validation and its stage
    // vocabulary are one subject, and interleaving them with the active-provider
    // config would make neither readable. Persistence still lives entirely
    // inside the `ai_config` domain store, on the SAME connection.
    "ai_config/stage_overrides.rs",
    // Same store, same connection: the web-search backend setting (SearXNG URL) that shares
    // this store so backup, restore, sync and factory reset cover it. Split out of
    // `ai_config/mod.rs`, which sits at the R8 cap.
    "ai_config/search_settings.rs",
    // Per-role achievement facts: persistence stays entirely inside the
    // `achievement_facts` domain store (own `achievement_facts.db`), same posture as
    // `referrals/mod.rs`; commands reach it only through the store's methods.
    "achievement_facts/mod.rs",
    "referrals/mod.rs",
    "dedup/mod.rs",
    "posting_history/mod.rs",
    "autopilot/found_jobs_db.rs",
    "discovered/mod.rs",
    // Same store, split only for R8: the reads/writes (`save`, `list`, deletes,
    // backup restore) on the SAME `CompanyContactStore` connection.
    "company_contacts/mod.rs",
    "company_contacts/ops.rs",
    "company_contacts/research/store.rs",
    // Same store, split only to stay under R8's LOC cap: the read queries
    // (`search`, the two watched-company reads, their row mapper) moved verbatim
    // out of `discovered/mod.rs` and run on the SAME `DiscoveredCompanyStore`
    // connection.
    "discovered/queries.rs",
    "email_watch/mod.rs",
    "jobs/mod.rs",
    // Same store, split only to stay under R8's LOC cap: the tracker's SQLite
    // half (schema, boot-time load, per-transition upsert) moved verbatim out of
    // `jobs/mod.rs` and runs on the SAME `JobTracker` connection.
    "jobs/persist.rs",
    "pipeline/cache/mod.rs",
    // The pipeline/agent run store: its own `pipeline_runs.db` (ADR-022 shape —
    // `db::open` + position-indexed migrations), backed up via `DataStore` and
    // wiped via `Resettable`, exactly like the per-domain stores above. It sits
    // under `pipeline/` rather than at the top level because `kind` — not a
    // separate module — is what separates a résumé run from an agent run, so a
    // sibling store would have been a second copy of the same two tables. Split
    // across three files only to stay under R8's LOC cap (store.rs: open/CRUD;
    // maintenance.rs: retention/deletion; import_export.rs: the backup
    // `DataStore` surface) — same connection, same store, not a new exception.
    "pipeline/runs/store.rs",
    "pipeline/runs/maintenance.rs",
    "pipeline/runs/import_export.rs",
    // Per-board reliability history (Track B1): one row per board, folded from
    // every scrape run's `BoardScrapeSummary`. Same ADR-022 shape as the stores
    // above (`db::open` + position-indexed migrations, `Resettable`); it sits
    // under `scraping/` rather than at the top level because the thing it
    // remembers IS a scraping concern and the engine that writes it is its only
    // producer.
    "scraping/board_health/store.rs",
    // Reads the installed browser's EXTERNAL Cookies SQLite (read-only, copied to
    // temp) for session import — not our app DB, so it has no domain store. R3
    // confines OUR persistence; reading a foreign SQLite legitimately needs
    // rusqlite at the read site. See scraping::board_login::import::decrypt.
    "scraping/board_login/import/decrypt.rs",
    // FTS5 full-text ranking over an EPHEMERAL `Connection::open_in_memory()`
    // rebuilt fresh per hybrid search and dropped with it — not a domain
    // store (nothing survives the call, nothing is opened from `data_dir()`),
    // so it has no `db::open`/migrations/`DataStore` shape to fit. Same
    // posture as `scraping/board_login/import/decrypt.rs`'s exception just
    // above: R3 confines OUR PERSISTENCE, and this holds none.
    "retrieval/lexical.rs",
];

#[test]
fn r3_rusqlite_only_in_stores() {
    let v: Vec<_> = sources()
        .iter()
        .filter(|f| !f.is_test && !R3_ALLOW.contains(&f.rel.as_str()))
        .filter_map(|f| first_hit(&f.content, &["rusqlite::"]).map(|(l, t)| (f.rel.clone(), l, t)))
        .collect();
    fail_if_any(
        "R3",
        "`rusqlite::` must be confined to db.rs/error.rs and per-domain stores",
        &v,
    );
}

// ── R4: env access only in `platform/**` ─────────────────────────────────────────────
// Env access is fully centralized in platform::config (ollama_host, env_override,
// extension_dev_origins, data_dir), so no non-platform source needs an allowlist entry.
const R4_ALLOW: &[&str] = &[];

#[test]
fn r4_env_access_only_in_platform() {
    let v: Vec<_> = sources()
        .iter()
        .filter(|f| !f.is_test && f.module != "platform" && !R4_ALLOW.contains(&f.rel.as_str()))
        .filter_map(|f| {
            first_hit(&f.content, &["std::env::var", "AJH_DATA_DIR"])
                .map(|(l, t)| (f.rel.clone(), l, t))
        })
        .collect();
    fail_if_any(
        "R4",
        "`std::env::var`/`AJH_DATA_DIR` must only be read inside platform/**",
        &v,
    );
}

// ── R5: `reqwest::Client` construction only in `net/http.rs` ──────────────────────────

#[test]
fn r5_reqwest_client_only_in_net_http() {
    let v: Vec<_> = sources()
        .iter()
        .filter(|f| !f.is_test && f.rel != "net/http.rs")
        .filter_map(|f| {
            first_hit(
                &f.content,
                &["reqwest::Client::new(", "reqwest::Client::builder("],
            )
            .map(|(l, t)| (f.rel.clone(), l, t))
        })
        .collect();
    fail_if_any(
        "R5",
        "construct reqwest clients only via net::http (shared()/build_client())",
        &v,
    );
}

// ── R6: no stringly-typed `Result<_, String>` outside `error.rs` ─────────────────────

#[test]
fn r6_no_stringly_result() {
    let mut v = Vec::new();
    for f in sources()
        .iter()
        .filter(|f| !f.is_test && f.rel != "error.rs")
    {
        for (i, line) in f.content.lines().enumerate() {
            let trimmed = line.trim_start();
            if trimmed.starts_with("//") || trimmed.starts_with('*') {
                continue; // ignore doc/comment mentions
            }
            if line.contains("Result<") && line.contains(", String>") {
                v.push((f.rel.clone(), i + 1, line.to_string()));
                break;
            }
        }
    }
    fail_if_any(
        "R6",
        "use AppResult/AppError instead of Result<_, String> for fallible internals",
        &v,
    );
}

// ── R7: no upward layer imports (the only blessed exceptions are W-1 + W-9) ───────────
// (source_module, target_module) pairs allowed to point "up". See docs/architecture-rules.md.
const R7_ALLOW: &[(&str, &str)] = &[
    // W-9: error's From<DomainError> impls reference these domain error enums.
    ("error", "extraction"),
    // W-1: ai_provider lives under commands/ today; consumers reach up until it is
    // relocated to a top-level module. autopilot_scheduler invokes the autopilot command.
    ("pipeline", "commands"),
    // …the GENERATED cross-language constants: the `pipeline:stage`
    // sectionKey grammar (`is_pipeline_section_key`), the depth vocabulary, and
    // the run-deadline terms. Pure compile-time `&str`/`usize` literals emitted
    // by `pnpm gen:ipc`, exactly like the `scraping -> ipc_contracts` edge
    // below. Same TODO(arch): host the cross-language consts in an L0 module.
    ("pipeline", "ipc_contracts"),
    ("documents", "commands"),
    // ai_config (L1) reads ProviderId/validate_model from commands::ai_provider,
    // exactly like documents::embed — same W-1 exception until ai_provider is
    // relocated out of commands/.
    ("ai_config", "commands"),
    // …and the GENERATED stage vocabulary (`ipc_contracts::events::PIPELINE_STAGES`),
    // which is what makes an `ai_stage_overrides` row's `stage` a closed set at
    // WRITE and IMPORT time rather than only at the command boundary. A pure
    // compile-time `&[&str]` emitted by `pnpm gen:ipc` — identical to the
    // `scraping -> ipc_contracts` and `pipeline -> ipc_contracts` edges below/above,
    // and carrying the same TODO(arch): host the cross-language consts in an L0
    // module and all three clear.
    ("ai_config", "ipc_contracts"),
    ("postings", "commands"),
    ("autopilot_scheduler", "commands"),
    // Centralized event emit: autopilot_helpers (L2) streams scrape progress via
    // the L3 `events` helper (crate::events::emit_event + channel consts), the same
    // shell-reach it already has for `commands`. R2 likewise allowlists this file.
    ("autopilot_helpers", "events"),
    // accent_watcher (L0 platform) emits via the L3 events helper; same shell-reach as
    // autopilot_helpers->events. TODO(arch): emitter port.
    ("platform", "events"),
    // The aggregator (L1 scraping) reads the generated credential-slot consts from
    // ipc_contracts::provider_slots — pure compile-time `&str` literals (the single
    // cross-language source of truth, like the L3 events channel consts that L0/L2
    // already reach up for). No runtime/layer coupling. TODO(arch): host the
    // cross-language consts in an L0 module so this exception clears.
    ("scraping", "ipc_contracts"),
    // Contact lookup (L1 company_contacts) reads the same generated credential-slot
    // const (`HUNTER_KEY`) for the optional Hunter.io key, identical to the
    // `scraping -> ipc_contracts` edge above; same TODO(arch).
    ("company_contacts", "ipc_contracts"),
    // Email-watch scheduler (L2, task #23 PR B) invokes
    // `commands::notifications::push_and_notify` to deliver a match — the
    // same upward shell-reach `autopilot_scheduler` has for
    // `commands::autopilot::autopilot_run`, deliberately kept OFF the L1
    // `email_watch` store (see that module's L1 comment above).
    ("email_watch_scheduler", "commands"),
    // Same call site also builds the `NewNotification`/`NotificationRoute`
    // payload types `push_and_notify` takes — both live in the L3
    // `notifications` module (the persisted Notification Center store).
    ("email_watch_scheduler", "notifications"),
    // A successful (Ok(true)) `apply_matched_intent` write emits
    // `APPLICATIONS_CHANGED` via the L3 `events` helper — same shell-reach
    // as `autopilot_helpers -> events` above, so an already-open
    // `/applications/$id` page refreshes instead of showing a stale
    // pre-write status until the user navigates away and back.
    ("email_watch_scheduler", "events"),
    // Follow-up reminder sweep (L2): identical shell-reach to the email-watch
    // scheduler above — `commands::notifications::push_and_notify` plus the
    // `NewNotification`/`NotificationRoute` payload types — deliberately kept
    // OFF the L1 `applications` store.
    ("reminder_scheduler", "commands"),
    ("reminder_scheduler", "notifications"),
];

#[test]
fn r7_no_upward_layer_imports() {
    let mut v = Vec::new();
    for f in sources().iter().filter(|f| !f.is_test) {
        let Some(src_layer) = layer_of(&f.module) else {
            continue;
        };
        for dep in crate_refs(&f.content) {
            if dep == f.module {
                continue;
            }
            let Some(dep_layer) = layer_of(&dep) else {
                continue;
            };
            if dep_layer > src_layer && !R7_ALLOW.contains(&(f.module.as_str(), dep.as_str())) {
                let needle = format!("crate::{dep}");
                let (line, text) =
                    first_hit(&f.content, &[needle.as_str()]).unwrap_or((0, dep.clone()));
                v.push((
                    f.rel.clone(),
                    line,
                    format!(
                        "L{src_layer} {} -> L{dep_layer} {dep}: {}",
                        f.module,
                        text.trim()
                    ),
                ));
            }
        }
    }
    v.sort();
    v.dedup();
    fail_if_any(
        "R7",
        "a lower layer must not depend on a higher one (no upward crate:: imports)",
        &v,
    );
}

#[test]
fn r7_allowlist_has_no_dead_entries() {
    let files = sources();
    let stale: Vec<_> = R7_ALLOW
        .iter()
        .filter(|(src, dst)| {
            !files
                .iter()
                .filter(|f| !f.is_test && f.module == *src)
                .any(|f| crate_refs(&f.content).contains(*dst))
        })
        .collect();
    assert!(
        stale.is_empty(),
        "R7 allowlist edges no longer present (remove them): {stale:?}"
    );
}

// ── R8: a hard LOC cap per file, ratcheted from a baseline ──────────────────────────
// Every `.rs` file `sources()` finds counts, test files included. The count is CODE lines
// (blank and comment lines excluded — see `code_loc`). Files already over the cap are
// ratcheted in `tests/r8_baseline.txt`: they may shrink or be deleted, never grow.
const HARD_CAP_LOC: usize = 300;

// The cap is a forcing function, not a goal in itself: a file that genuinely reads worse split
// (one cohesive state machine, one table) may go up to `R8_EXCEPTION_CEILING` if listed here with
// the reason. Never past the ceiling; an entry whose file is back under the cap is stale.
const R8_EXCEPTION_CEILING: usize = 400;
const R8_EXCEPTIONS: &[(&str, &str)] = &[];

const R8_BASELINE_FILE: &str = "r8_baseline.txt";

const R8_BASELINE_HEADER: &str = "\
# R8 size baseline — one line per file over HARD_CAP_LOC: `<loc>\t<rel>`, `rel` = path under src/.
# `<loc>` is CODE lines (blank and comment lines excluded).
# A baselined file may shrink or be deleted, never grow; a new over-cap file is not baselined.
# Regenerate after a split with: R8_BLESS=1 cargo test --test architecture
";

// ── R8b: tests live out of line, in Rust's standard layout ──────────────────────────
// The tests of `foo.rs` live in `foo/tests.rs`, declared with a plain `#[cfg(test)] mod tests;`.
// An inline body or `#[path]` wiring is a violation; existing ones are ratcheted below.
const R8B_BASELINE_FILE: &str = "r8b_inline_tests_baseline.txt";

const R8B_BASELINE_HEADER: &str = "\
# R8b test-layout baseline — one `src/`-relative path per line, sorted, for files that still
# carry an inline `#[cfg(test)] mod … { … }` body or `#[path]`-wired tests; a listed file must still have one.
# Regenerate with: R8_BLESS=1 cargo test --test architecture
";

const R8B_INLINE_MSG: &str =
    "inline or `#[path]`-wired `#[cfg(test)]` module — move it to `<stem>/tests.rs`, declare `mod tests;`";
const R8B_STALE_MSG: &str = "no inline or `#[path]`-wired test module left";

/// `tests/<name>` next to the crate root, so a run does not depend on the process's cwd.
fn tests_path(name: &str) -> PathBuf {
    let dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("tests");
    dir.join(name)
}

/// Write `rows` under `header` into `name`; only reachable from an `R8_BLESS=1` run.
fn bless(name: &str, header: &str, rows: impl Iterator<Item = String>) {
    let mut body = String::from(header);
    for row in rows {
        body.push_str(&row);
        body.push('\n');
    }
    fs::write(tests_path(name), &body).expect("blessing run must write the baseline");
}

/// Read a baseline into `rel -> loc`: `<loc>\t<rel>` per line when `counted`, else one path
/// per line. `#` and blank lines are skipped; anything unparsable fails, naming the line.
fn read_baseline(name: &str, counted: bool) -> BTreeMap<String, usize> {
    let raw = fs::read_to_string(tests_path(name)).unwrap_or_else(|e| {
        panic!("tests/{name} could not be read ({e}) — restore it, or re-run with R8_BLESS=1")
    });
    let (mut out, mut bad) = (BTreeMap::new(), Vec::new());
    for (i, line) in raw.lines().enumerate() {
        let t = line.trim();
        if t.is_empty() || t.starts_with('#') {
            continue;
        }
        let entry = match (counted, t.split_once('\t')) {
            (true, Some((c, r))) => c.trim().parse::<usize>().ok().map(|n| (r.trim(), n)),
            (false, None) if !t.contains(char::is_whitespace) => Some((t, 0)),
            _ => None,
        };
        match entry {
            Some((r, loc)) if !r.is_empty() && !out.contains_key(r) => {
                out.insert(r.into(), loc);
            }
            _ => bad.push(format!("  tests/{name}:{}  {t}", i + 1)),
        }
    }
    assert!(bad.is_empty(), "malformed lines:\n{}", bad.join("\n"));
    out
}

/// True when `line` opens an inline `mod <ident> {` body, behind any visibility prefix.
fn opens_inline_test_mod(line: &str) -> bool {
    let head = line.trim();
    let head = head.strip_prefix("pub").map_or(head, |rest| {
        let rest = rest.trim_start();
        rest.strip_prefix('(')
            .and_then(|p| p.split_once(')'))
            .map_or(rest, |(_, t)| t.trim_start())
    });
    // One identifier then the brace: `mod a::b {` and the wired `mod tests;` both fail here.
    head.strip_prefix("mod ").is_some_and(|r| {
        let rest = r.split("//").next().unwrap_or(r).trim_end();
        let ident = rest.strip_suffix('{').unwrap_or("").trim();
        let one_word = !ident.is_empty() && !ident.starts_with(|c: char| c.is_ascii_digit());
        one_word && ident.chars().all(|c| c.is_alphanumeric() || c == '_')
    })
}

/// 1-indexed line of the first inline `#[cfg(test)] mod … { … }` body or `#[path]`-wired test
/// module, if any. Only the literal marker is matched; attributes, comments and blank lines may follow it.
fn inline_test_mod_line(content: &str) -> Option<usize> {
    let lines: Vec<&str> = content.lines().collect();
    for (i, line) in lines.iter().enumerate() {
        if line.trim() != "#[cfg(test)]" {
            continue;
        }
        let mut j = i + 1;
        while lines.get(j).is_some_and(|l| {
            let t = l.trim();
            t.is_empty() || t.starts_with("#[") || is_comment_line(l)
        }) {
            j += 1;
        }
        let path_wired = lines[i + 1..j]
            .iter()
            .any(|l| l.trim_start().starts_with("#[path"));
        if path_wired || lines.get(j).is_some_and(|next| opens_inline_test_mod(next)) {
            return Some(j + 1);
        }
    }
    None
}

#[test]
fn r8_no_oversized_modules() {
    let files = sources();
    let loc_of: BTreeMap<&str, usize> = files
        .iter()
        .map(|f| (f.rel.as_str(), code_loc(&f.content)))
        .collect();
    let excepted = |rel: &str| R8_EXCEPTIONS.iter().any(|(r, _)| *r == rel);
    let over: BTreeMap<&str, usize> = loc_of
        .iter()
        .filter(|(rel, loc)| {
            **loc > HARD_CAP_LOC && !(excepted(rel) && **loc <= R8_EXCEPTION_CEILING)
        })
        .map(|(&rel, &loc)| (rel, loc))
        .collect();

    if std::env::var("R8_BLESS").is_ok_and(|v| v == "1") {
        let rows = over.iter().map(|(rel, &loc)| format!("{loc}\t{rel}"));
        bless(R8_BASELINE_FILE, R8_BASELINE_HEADER, rows);
        return;
    }

    let mut v: Vec<(String, usize, String)> = Vec::new();
    for &(rel, why) in R8_EXCEPTIONS {
        let msg = match loc_of.get(rel) {
            _ if why.trim().is_empty() => "R8_EXCEPTIONS entry needs a reason".to_string(),
            None => "no longer exists — remove it from R8_EXCEPTIONS".to_string(),
            Some(&loc) if loc <= HARD_CAP_LOC => {
                format!("{loc} LOC now fits — remove it from R8_EXCEPTIONS")
            }
            Some(&loc) if loc > R8_EXCEPTION_CEILING => {
                format!("{loc} LOC — over the {R8_EXCEPTION_CEILING}-line exception ceiling")
            }
            Some(_) => continue,
        };
        v.push((rel.to_string(), 0, msg));
    }

    let baseline = read_baseline(R8_BASELINE_FILE, true);
    let present: BTreeSet<&str> = files.iter().map(|f| f.rel.as_str()).collect();
    for (rel, &loc) in &over {
        // No entry → a new file over the cap. A lower recorded count → it grew. Otherwise it
        // shrank, or sits exactly at its baseline, and the ratchet is satisfied.
        let msg = match baseline.get(*rel) {
            None => format!("{loc} LOC — new file over the {HARD_CAP_LOC}-line cap, split it"),
            Some(&r) if loc > r => format!("{loc} LOC — grew past its baseline of {r}"),
            _ => continue,
        };
        let line = baseline.get(*rel).map_or(HARD_CAP_LOC + 1, |&r| r + 1);
        v.push(((*rel).to_string(), line, msg));
    }
    for (rel, &r) in &baseline {
        if over.contains_key(rel.as_str()) {
            continue;
        }
        let why = if present.contains(rel.as_str()) {
            "now fits"
        } else {
            "no longer exists"
        };
        let msg = format!("{why} — remove it from tests/{R8_BASELINE_FILE}");
        v.push((rel.clone(), r, msg));
    }
    fail_if_any("R8", "over the LOC cap, or a stale baseline entry", &v);
}

#[test]
fn r8b_tests_in_sibling_files() {
    let files = sources();
    let inline: BTreeMap<&str, usize> = files
        .iter()
        .filter_map(|f| inline_test_mod_line(&f.content).map(|line| (f.rel.as_str(), line)))
        .collect();

    if std::env::var("R8_BLESS").is_ok_and(|v| v == "1") {
        let rows = inline.keys().copied().map(String::from);
        bless(R8B_BASELINE_FILE, R8B_BASELINE_HEADER, rows);
        return;
    }

    let listed = read_baseline(R8B_BASELINE_FILE, false);
    let mut v: Vec<(String, usize, String)> = Vec::new();
    for (rel, &line) in &inline {
        if !listed.contains_key(*rel) {
            v.push(((*rel).to_string(), line, R8B_INLINE_MSG.to_string()));
        }
    }
    for rel in listed.keys() {
        if !inline.contains_key(rel.as_str()) {
            let msg = format!("{R8B_STALE_MSG} — remove it from tests/{R8B_BASELINE_FILE}");
            v.push((rel.clone(), 0, msg));
        }
    }
    fail_if_any("R8B", "tests must live in <stem>/tests.rs", &v);
}

// ── R15: no `.display()` inside a `log::*!`/`tracing::*!` call ───────────────────────
// `.display()` (and equivalent path formatting) renders the OS-native absolute path —
// under the user's home directory on every platform — directly into a log line. Those
// lines land in `crashes.log` and the diagnostics bundle a user might send us, so this is
// a privacy leak, not a style nit (AGENTS.md: never output an absolute path anywhere,
// logs explicitly included).
//
// A `.display()` OUTSIDE a log/tracing macro — e.g. building an `AppError` message the
// renderer shows the user about their OWN file — is a different, legitimate case and is
// deliberately not scanned here; only the log-macro argument span is in scope.
const R15_ALLOW: &[&str] = &[];

/// Both the fully-qualified call form and the bare one. The bare markers are NOT
/// redundant: `extraction/{mod,pdf,registry}.rs` really do `use tracing::warn;`
/// and then call `warn!(…)`, which a qualified-only marker list cannot see — so
/// the rule silently exempted three modules. A bare marker also matches the
/// qualified form (`log::warn!(` contains `warn!(`), which is harmless: the
/// span scan below is idempotent per line. Over-matching a lookalike macro
/// (`my_error!(`) is likewise harmless — a `.display()` inside ANY macro
/// argument that reaches a log sink is the leak this rule exists to stop.
const LOG_MACRO_MARKERS: &[&str] = &["error!(", "warn!(", "info!(", "debug!(", "trace!("];

/// The lines spanning one macro call starting at `lines[start]`, up to and including its
/// closing `);`. Bounded so a malformed/unusually long call can't scan the rest of the
/// file.
///
/// Relies on this codebase's consistent `rustfmt` output, with one correction: "the first
/// line ending in `);`" is NOT always the outer call's close. A macro argument containing a
/// block or closure can hold a *statement* that ends in `);` at a DEEPER indent, e.g.
///
/// ```ignore
/// log::info!("{}", {
///     let p = compute_path();      // <- ends in `);`, but is not the close
///     p.display()                  // <- the real leak, one line further down
/// });
/// ```
///
/// Ending the span at that inner statement hid the leak entirely. So the close must also be
/// at an indent no deeper than the macro's own line — which is exactly how rustfmt formats
/// the outer `);`. Falls back to the first `);` at any indent if none matches, so a call
/// rustfmt has not touched still gets a bounded (if imperfect) span rather than none.
fn macro_call_span<'a>(lines: &'a [&'a str], start: usize) -> &'a [&'a str] {
    const MAX_SPAN: usize = 20;
    let indent = |l: &str| l.len() - l.trim_start().len();
    let open_indent = indent(lines[start]);
    let last = start + MAX_SPAN.min(lines.len() - start) - 1;
    let closes = |i: usize| lines[i].trim_end().ends_with(");");
    let end = (start..=last)
        .find(|&i| closes(i) && indent(lines[i]) <= open_indent)
        .or_else(|| (start..=last).find(|&i| closes(i)))
        .unwrap_or(start);
    &lines[start..=end]
}

/// `(1-indexed line, matched line text)` for every `.display()` found inside a
/// `log::*!`/`tracing::*!` call's argument span in `content`. Pure text-scan, no `sources()`
/// dependency, so it is directly unit-testable against synthetic snippets below.
fn find_display_leaks(content: &str) -> Vec<(usize, String)> {
    let lines: Vec<&str> = content.lines().collect();
    let mut hits = Vec::new();
    let mut i = 0;
    while i < lines.len() {
        if !is_comment_line(lines[i]) && LOG_MACRO_MARKERS.iter().any(|m| lines[i].contains(m)) {
            let span = macro_call_span(&lines, i);
            if let Some(offset) = span
                .iter()
                .position(|l| !is_comment_line(l) && l.contains(".display()"))
            {
                hits.push((i + 1 + offset, span[offset].to_string()));
            }
            i += span.len();
            continue;
        }
        i += 1;
    }
    hits
}

#[test]
fn r15_no_display_in_log_macros() {
    let mut v = Vec::new();
    for f in sources()
        .iter()
        .filter(|f| !f.is_test && !R15_ALLOW.contains(&f.rel.as_str()))
    {
        for (line, text) in find_display_leaks(&f.content) {
            v.push((f.rel.clone(), line, text));
        }
    }
    fail_if_any(
        "R15",
        "`.display()` must not appear inside a log::*!/tracing::*! call — it leaks an \
         absolute, username-bearing path into logs and diagnostics bundles; log a file \
         name (`.file_name()`) or a stable caller-supplied label instead",
        &v,
    );
}

#[cfg(test)]
mod r15_detection_logic {
    use super::find_display_leaks;

    /// True positive: the exact multi-line shape both real violations this rule guards
    /// against had (the `.display()` argument on a line separate from the macro-opening
    /// line) — a same-line-only scan would have missed both.
    #[test]
    fn flags_display_on_a_later_line_of_a_multiline_log_call() {
        let src = r#"
fn f() {
    log::error!(
        "[postings] failed to write {}: {e}",
        tmp.display()
    );
}
"#;
        let hits = find_display_leaks(src);
        assert_eq!(hits.len(), 1, "must flag exactly one leak; got {hits:?}");
        assert!(hits[0].1.contains(".display()"));
    }

    /// True positive: a single-line call is also covered (opening line == closing line).
    #[test]
    fn flags_display_on_a_single_line_log_call() {
        let src = r#"log::warn!("mkdir {} failed: {e}", parent.display());"#;
        let hits = find_display_leaks(src);
        assert_eq!(hits.len(), 1, "single-line call must still be flagged");
    }

    /// True positive: a BARE macro call (`use tracing::warn;` then `warn!(…)`), which the
    /// original fully-qualified-only marker list could not see at all. Three real modules
    /// (`extraction/{mod,pdf,registry}.rs`) import the macro exactly this way, so the rule
    /// silently exempted them.
    #[test]
    fn flags_display_in_a_bare_imported_macro_call() {
        let src = r#"
use tracing::warn;
fn f() {
    warn!("could not read {}: {e}", path.display());
}
"#;
        let hits = find_display_leaks(src);
        assert_eq!(
            hits.len(),
            1,
            "a bare `warn!(…)` call must be flagged; got {hits:?}"
        );
    }

    /// True positive: an interposed statement ending in `);` at a DEEPER indent must not
    /// end the span early. This is the documented risk in `macro_call_span`'s heuristic —
    /// before the indent guard, the scan stopped at `compute_path();` and the real
    /// `.display()` one line further down was never seen.
    #[test]
    fn flags_display_after_an_inner_statement_that_ends_in_a_paren_semicolon() {
        let src = r#"
fn f() {
    log::info!("{}", {
        let p = compute_path();
        p.display()
    });
}
"#;
        let hits = find_display_leaks(src);
        assert_eq!(
            hits.len(),
            1,
            "an inner `);` must not truncate the span before the leak; got {hits:?}"
        );
        assert!(hits[0].1.contains(".display()"));
    }

    /// True negative: a `.display()` used to build a user-facing `AppError` — never
    /// wrapped in a log/tracing macro — is the documented legitimate case and must not
    /// be flagged.
    #[test]
    fn does_not_flag_display_outside_a_log_macro() {
        let src = r#"
fn f() -> AppResult<()> {
    Err(AppError::Storage(format!("could not read {}", path.display())))
}
"#;
        assert!(
            find_display_leaks(src).is_empty(),
            "a user-facing AppError is not a log call and must not be flagged"
        );
    }

    /// True negative: a `.display()` mentioned only in a comment (e.g. explaining why it
    /// was removed) must not trip the rule.
    #[test]
    fn does_not_flag_display_inside_a_comment() {
        let src = r#"
fn f() {
    log::error!(
        // a `.display()` here would leak the path
        "[postings] save skipped"
    );
}
"#;
        assert!(find_display_leaks(src).is_empty());
    }
}

// ── Fencing: the `job_complete` producer set is CLOSED and hand-listed ────────────────
// `extension_bridge::agent_call`'s response walk exempts a `JobRecord`'s whole `result`
// subtree from prompt-injection fencing (`JOB_RECORD_ANCHOR_FIELDS`), so WHAT each
// producer completes with is a security property of this crate, not an implementation
// detail. The warning that spells the exemption out lives on `commands::jobs::job_complete`,
// the single mutator every completion funnels through — but a warning nobody is forced to
// read stops nothing. This test is the forcing function: the live call sites must equal the
// hand-written list below, so a ninth producer fails the build until someone enumerates it
// here, and enumerating it means reading the exemption. A guard derived only from the
// source would accept the new producer silently, which is the failure mode the repo's own
// "a guard driven off its own data can't catch a deletion" lesson names.
//
// `(file, enclosing fn)` — a fn appears twice when it completes on two branches. Sorted.
const JOB_COMPLETE_PRODUCERS: &[(&str, &str)] = &[
    ("commands/ai/embeddings.rs", "run_embed_job"),
    ("commands/ai/local_models.rs", "ai_pull_model"),
    ("commands/ai_provider/cli_agent/stream.rs", "emit_done"),
    ("commands/ai_provider/stream/finish.rs", "finish"),
    ("commands/autopilot/run.rs", "autopilot_run"),
    ("commands/resume_pipeline/run.rs", "execute"),
    ("commands/resume_pipeline/run.rs", "execute"),
    ("commands/scrape/run.rs", "scrape_boards"),
    ("commands/scrape/run.rs", "scrape_url"),
];

/// The name of the nearest `fn` declared at or above `hit` — the enclosing item for a call
/// inside it, including one inside a nested closure/`async move` block (every real call site
/// today). Comment lines are skipped so a doc comment naming a fn can't be mistaken for one.
fn enclosing_fn(lines: &[&str], hit: usize) -> String {
    for line in lines[..=hit].iter().rev() {
        if is_comment_line(line) {
            continue;
        }
        let mut head = line.trim_start();
        for prefix in [
            "pub(crate) ",
            "pub(super) ",
            "pub ",
            "async ",
            "unsafe ",
            "const ",
        ] {
            head = head.strip_prefix(prefix).unwrap_or(head);
        }
        if let Some(rest) = head.strip_prefix("fn ") {
            return rest
                .split(['(', '<'])
                .next()
                .unwrap_or_default()
                .trim()
                .to_string();
        }
    }
    "<none>".to_string()
}

/// The identifier every producer calls. Matched as a SUBSTRING, so a path-qualified
/// `crate::commands::jobs::job_complete(…)` — how every real call site writes it — counts.
const JOB_COMPLETE_IDENT: &str = "job_complete";

/// Whether the first non-whitespace character after byte `from` on `lines[line]` is a `(`,
/// i.e. the identifier ending there is being CALLED.
///
/// Rust allows any run of whitespace — NEWLINES included — between a callee and its argument
/// list, so a detector keyed on the literal `job_complete(` silently drops a producer written
/// as `job_complete (`, or one whose paren rustfmt pushed onto the next line. A guard that
/// misses a producer fails OPEN (the new completion never gets enumerated, so nobody is forced
/// to read the fencing exemption warning), which is the direction that matters here. Blank and
/// comment-only lines are stepped over the same way [`enclosing_fn`] steps over them.
///
/// Deliberately NO turbofish handling: `job_complete` is not generic, and accepting `::<…>(`
/// would mean parsing generic arguments to find the matching `>` — a real parser's job, not a
/// scan's. A future generic producer trips the hand-written list by failing this scan, which is
/// the safe way to discover it.
fn opens_a_call(lines: &[&str], line: usize, from: usize) -> bool {
    if let Some(rest) = lines[line].get(from..) {
        let rest = rest.trim_start();
        if !rest.is_empty() {
            return rest.starts_with('(');
        }
    }
    lines[line + 1..]
        .iter()
        .find(|l| !l.trim().is_empty() && !is_comment_line(l))
        .is_some_and(|l| l.trim_start().starts_with('('))
}

/// Every real `job_complete` call in `src`, as the enclosing fn name, in source order.
/// The definition itself (`fn job_complete`, however it is spaced) is skipped, and so are
/// comment lines, so a doc comment naming the function never counts as a producer.
///
/// Split out from [`job_complete_call_sites`] so the detection can be exercised against inline
/// fixtures (see `job_complete_detection_logic`) without inventing a fake producer in the
/// real tree.
fn job_complete_sites_in(src: &str) -> Vec<String> {
    let lines: Vec<&str> = src.lines().collect();
    let mut sites = Vec::new();
    for (i, line) in lines.iter().enumerate() {
        if is_comment_line(line) {
            continue;
        }
        let mut from = 0;
        while let Some(off) = line[from..].find(JOB_COMPLETE_IDENT) {
            let start = from + off;
            let end = start + JOB_COMPLETE_IDENT.len();
            from = end;
            // `fn job_complete` is the definition, not a producer.
            if line[..start].trim_end().ends_with("fn") {
                continue;
            }
            if opens_a_call(&lines, i, end) {
                sites.push(enclosing_fn(&lines, i));
            }
        }
    }
    sites
}

/// Every real `job_complete` call in non-test source, as `(file, enclosing fn)`.
/// The definition itself is skipped; everything else in the tree is in scope, which is what
/// lets a producer added in a BRAND NEW file trip this rule.
fn job_complete_call_sites() -> Vec<(String, String)> {
    let mut sites = Vec::new();
    for f in sources().iter().filter(|f| !f.is_test) {
        sites.extend(
            job_complete_sites_in(&f.content)
                .into_iter()
                .map(|func| (f.rel.clone(), func)),
        );
    }
    sites.sort();
    sites
}

#[test]
fn job_complete_producers_match_a_hand_written_list() {
    let live = job_complete_call_sites();
    let expected: Vec<(String, String)> = JOB_COMPLETE_PRODUCERS
        .iter()
        .map(|(f, fun)| (f.to_string(), fun.to_string()))
        .collect();
    assert_eq!(
        live, expected,
        "\nthe set of `commands::jobs::job_complete` call sites changed.\n\
         A job's `result` is EXEMPT from the agent layer's prompt-injection fencing \
         (`extension_bridge::agent_call::JOB_RECORD_ANCHOR_FIELDS` skips its whole subtree), \
         so read the warning on `commands::jobs::job_complete` before updating \
         JOB_COMPLETE_PRODUCERS in tests/architecture.rs: a completion carrying NEW \
         third-party text — a scraped posting, an uploaded document's text, an ATS question \
         label — must fence it itself, because nothing downstream will."
    );
}

/// The scan's own behaviour, driven by inline fixtures rather than by the real tree — the
/// hand-written list above only ever proves the two agree TODAY, and both are derived from the
/// same `job_complete(` literal, so neither could catch the detector failing to SEE a call.
#[cfg(test)]
mod job_complete_detection_logic {
    use super::*;

    /// True positive, baseline: the shape every producer is written in today.
    #[test]
    fn counts_a_path_qualified_call() {
        let src = "fn producer() {\n    crate::commands::jobs::job_complete(app, id, result);\n}\n";
        assert_eq!(job_complete_sites_in(src), vec!["producer".to_string()]);
    }

    /// True positive: a space between the identifier and its argument list. Legal Rust, and
    /// invisible to a detector keyed on the literal `job_complete(` — the producer would just
    /// stop being enumerated, with nothing failing to say so.
    #[test]
    fn counts_a_call_with_a_space_before_the_paren() {
        let src =
            "fn producer() {\n    crate::commands::jobs::job_complete (app, id, result);\n}\n";
        assert_eq!(
            job_complete_sites_in(src),
            vec!["producer".to_string()],
            "`job_complete (` is the same call with one extra space"
        );
    }

    /// True positive: the argument list opening on the NEXT line — what rustfmt does when the
    /// qualified path is long enough to fill the line on its own.
    #[test]
    fn counts_a_call_with_a_newline_before_the_paren() {
        let src =
            "fn producer() {\n    crate::commands::jobs::job_complete\n        (app, id, result);\n}\n";
        assert_eq!(
            job_complete_sites_in(src),
            vec!["producer".to_string()],
            "a newline between the callee and its arguments is still a call"
        );
    }

    /// True negative: the definition is not a producer — including when IT is the thing
    /// written with a space, which the old `line.contains(\"fn job_complete(\")` guard would
    /// have stopped excluding the moment the tolerance above was added.
    #[test]
    fn does_not_count_the_definition() {
        let src = "pub fn job_complete (app: &AppHandle, id: &str, result: Value) {\n}\n";
        assert!(job_complete_sites_in(src).is_empty());
    }

    /// True negative: a LONGER identifier that merely starts with the name is not a call to it
    /// — `job_complete_producers_match_a_hand_written_list` is a real symbol in this file.
    #[test]
    fn does_not_count_a_longer_identifier() {
        let src = "fn f() {\n    job_complete_producers_match_a_hand_written_list();\n}\n";
        assert!(job_complete_sites_in(src).is_empty());
    }

    /// True negative: a commented-OUT call — the one fixture where the comment check is the
    /// only thing standing between the scan and a false producer, since the text after the
    /// identifier is a real argument list.
    #[test]
    fn does_not_count_a_commented_out_call() {
        let src = "fn f() {\n    // job_complete (app, id, result);\n}\n";
        assert!(job_complete_sites_in(src).is_empty());
    }
}
