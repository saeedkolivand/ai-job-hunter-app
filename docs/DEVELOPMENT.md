# Development Setup — AI Job Hunter

Last updated: 2026-12-08

<p align="center">
  <a href="https://tauri.app"><img alt="Tauri" src="https://img.shields.io/badge/Tauri-2.x-24C8DB?logo=tauri&logoColor=white"></a>
  <a href="https://www.rust-lang.org/"><img alt="Rust" src="https://img.shields.io/badge/Rust-stable-000000?logo=rust&logoColor=white"></a>
  <a href="https://www.typescriptlang.org/"><img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-7.0-3178C6?logo=typescript&logoColor=white"></a>
  <a href="https://react.dev/"><img alt="React" src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black"></a>
  <a href="https://tailwindcss.com/"><img alt="TailwindCSS" src="https://img.shields.io/badge/Tailwind-v4-06B6D4?logo=tailwindcss&logoColor=white"></a>
  <a href="https://ollama.com/"><img alt="Ollama" src="https://img.shields.io/badge/Ollama-local-000000?logo=ollama&logoColor=white"></a>
</p>

This guide gets you from zero to a running dev environment.

---

## Prerequisites

| Tool          | Version       | Install                            |
| ------------- | ------------- | ---------------------------------- |
| Node.js       | 20.11.0+      | [nodejs.org](https://nodejs.org)   |
| pnpm          | 11+           | `npm install -g pnpm`              |
| Rust (stable) | latest stable | [rustup.rs](https://rustup.rs)     |
| Ollama        | latest        | [ollama.com](https://ollama.com)   |
| Git           | any           | [git-scm.com](https://git-scm.com) |

### Windows-specific

Install the Visual C++ Build Tools (required for Rust compilation):

```powershell
winget install Microsoft.VisualStudio.2022.BuildTools
```

Or install via the [VS Build Tools installer](https://visualstudio.microsoft.com/visual-cpp-build-tools/).

Also install WebView2 (usually pre-installed on Windows 11):

```powershell
winget install Microsoft.EdgeWebView2Runtime
```

---

## Clone and Install

```bash
git clone https://github.com/saeedkolivand/ai-job-hunter-app.git
cd ai-job-hunter-app

# Install all workspace dependencies
pnpm install
```

This installs dependencies for all packages and apps via [pnpm][pnpm] workspaces.

---

## Start Ollama

[Ollama][ollama] must be running before you start the app (for AI features):

```bash
# Pull a model (first time only — choose one)
ollama pull mistral          # fast, good for most tasks
ollama pull llama3.2         # better quality
ollama pull neural-chat      # optimized for conversation

# Verify it's running
ollama list
curl http://127.0.0.1:11434/api/tags
```

On Windows, Ollama runs as a background service after installation. On macOS/Linux, run `ollama serve` in a separate terminal.

---

## Run the App

```bash
pnpm dev
```

This command (via Turbo) will:

1. Build all packages in dependency order
2. Start Vite dev server for the renderer (with HMR)
3. Launch the Tauri desktop window

The first build takes ~2 minutes (Rust compilation). Subsequent starts are fast (~5–10s).

### Frontend-only mode

If you're working only on the React UI:

```bash
pnpm dev:frontend
```

This starts the Vite dev server without Tauri. The app runs in your browser at `http://localhost:1420`. IPC calls use the mock client (`createMockClient()`), so all features work with simulated data.

---

## Project Scripts

```bash
# Development
pnpm dev              # Full Tauri app (default)
pnpm dev:frontend     # Browser-only (mock IPC)

# Building
pnpm build            # Build all packages (Turbo)
pnpm build:packages   # Build packages only (skip Tauri binary)
pnpm build:chrome     # Build the browser extension (Chrome / MV3)
pnpm build:firefox    # Build the browser extension (Firefox / MV3)
pnpm package          # Package the desktop installers

# Code quality
pnpm typecheck        # tsc --noEmit across all packages
pnpm lint             # ESLint across monorepo
pnpm lint:fix         # ESLint auto-fix (runs on commit via husky)
pnpm lint:strict      # --max-warnings 0 (CI mode)
pnpm format           # Prettier format all files (format:check to verify)
pnpm gen:ipc          # Regenerate Rust IPC structs from the shared Zod schemas
pnpm gen:workflows    # Regenerate the CI workflow catalog + status badges

# Testing
pnpm test             # Run Vitest in all packages
pnpm test:watch       # Watch mode (test:coverage for coverage)

# Cleanup
pnpm clean            # Remove dist/, .turbo/, node_modules/
pnpm storybook        # Run the @ajh/ui Storybook
```

---

## Workspace Structure

```
apps/
  desktop/              ← Tauri app (Rust core + React renderer)
    src-tauri/          ← Rust code (Cargo.toml, commands, DB, scrapers)
    src/
      tauri-client/     ← Tauri invoke/listen wiring
      renderer/         ← React app (routes, features, services, stores)
  extension/            ← Browser extension (MV3, Chrome + Firefox)
  landing/              ← Next.js 16 static export marketing site

packages/
  shared/               ← IPC contracts + Zod schemas + shared types
  ui/                   ← @ajh/ui component library
  prompts/              ← AI prompt templates
  translations/         ← i18n configuration + locale strings
  test-ids/             ← @ajh/test-ids — centralized test-id constants (drift-proof data-testid)
```

---

## Tech Stack

| Layer               | Technology                                                                |
| ------------------- | ------------------------------------------------------------------------- |
| Desktop shell       | [Tauri][tauri] 2.x: [Rust][rust] core + [React][react] renderer           |
| UI framework        | [React][react] 19, [TypeScript][typescript] 7                             |
| Routing             | [TanStack Router][tanstack-router] 1.x (file-based)                       |
| Server state        | [TanStack Query][tanstack-query] 5.x                                      |
| Client state        | [Zustand][zustand] 5                                                      |
| Styling             | [Tailwind CSS][tailwindcss] v4 + CSS custom properties                    |
| Animations          | [motion/react][motion-react]                                              |
| Build system        | [Vite][vite] 8 + [Turborepo][turborepo] (monorepo)                        |
| Package manager     | [pnpm][pnpm] 11 (workspaces)                                              |
| Local AI            | [Ollama][ollama]                                                          |
| Relational DB       | [SQLite][sqlite] via [rusqlite][rusqlite] ([Rust][rust] core)             |
| Search & ranking    | SQLite FTS5 (BM25) + optional vector similarity, fused with RRF           |
| Browser automation  | [chromiumoxide][chromiumoxide] ([Rust][rust]); Playwright for e2e only    |
| Document generation | Typst engine (`export/typst_engine/`) + [docx-rs][docx-rs] ([Rust][rust]) |
| Validation          | [Zod][zod] (shared schemas → generated [Rust][rust] structs)              |

---

## Working on Packages

### Modifying the UI library (`packages/ui`)

```bash
cd packages/ui
pnpm build        # rebuild the package
# or start watcher:
pnpm dev          # watch mode (if configured)
```

The renderer imports `@ajh/ui` via the workspace symlink. After rebuilding, Vite HMR picks up changes automatically.

### Modifying IPC contracts (`packages/shared`)

1. Edit `packages/shared/src/ipc/contracts/<namespace>.ts`
2. Run `pnpm --filter @ajh/shared gen:ipc` to regenerate `ipc_contracts/*.rs` (CI runs `gen:ipc:check` to enforce this)
3. Run `pnpm typecheck` to verify no breakage
4. Update the Rust command handler in `apps/desktop/src-tauri/src/commands/`
5. Update `apps/desktop/src/tauri-client/index.ts`
6. Update the service hook in `apps/desktop/src/renderer/services/`

### Modifying Rust code (`apps/desktop/src-tauri`)

Tauri compiles Rust automatically during `pnpm dev`. For manual compilation:

```bash
cd apps/desktop/src-tauri
cargo build         # debug build
cargo check         # fast type check only
cargo clippy        # lint
```

---

## Adding a New Route

[TanStack Router][tanstack-router] uses file-based routing in `apps/desktop/src/renderer/routes/`:

1. Create the route file: `routes/my-page.tsx`
2. Export a default component

   ```typescript
   // routes/my-page.tsx
   import { createFileRoute } from "@tanstack/react-router";
   import { PageShell } from "@/components/layout/PageShell";

   export const Route = createFileRoute("/my-page")({
     component: MyPage,
   });

   function MyPage() {
     return (
       <PageShell title="My Page">
         {/* content */}
       </PageShell>
     );
   }
   ```

3. Add the page to `components/layout/Sidebar/nav.ts` (the sidebar's page list as data — the help chat reads it too) and give its `tourId` an icon in the `NAV_ICONS` map in `components/layout/Sidebar/index.tsx`; a missing icon is a type error
4. Add the page's `nav.*` i18n key under `packages/translations/src/locales/` — every locale there, not just `en`

---

## Adding a New Feature

1. Create `renderer/features/my-feature/` directory
2. Add `components/`, `hooks/` subdirectories as needed
3. Export the top-level component from `index.tsx`
4. Import from the route file only via the index export

Never import internal feature components from outside the feature directory.

---

## Architecture in One Line

The React renderer never calls the OS directly; it talks to the Rust core over a typed IPC contract.

```
React renderer  →  service hook (React Query)  →  tauri-client  →  Rust #[tauri::command]  →  core (scrape · AI · export · DB)
                         apps/desktop/src/renderer/services            apps/desktop/src-tauri/src
```

IPC request shapes have a single source of truth: **[Zod][zod] schemas in `packages/shared`**, from which `pnpm gen:ipc` generates the matching [Rust][rust] structs, so the [TypeScript][typescript] and [Rust][rust] sides can't drift. The enforced checklist for a new IPC capability is rule 14 in [AGENTS.md](../AGENTS.md); the steps above (§Modifying IPC contracts) are the local walkthrough.

### Adding an AI provider / a job board

Config + adapter, no business-logic changes.

- **AI provider**: implement the provider adapter and register it; the rest of the app routes through the centralized provider abstraction (`Completer` / streaming contract). Reasoning, limits, and job state are normalized at the adapter boundary, so the renderer holds one contract and zero per-provider branching.
- **Job board**: add an entry to the scraper registry (`scraping/boards/mod.rs` `SCRAPERS`); discovery is registry-driven, so no caller changes.

### Conventions & guardrails

- **PRs only**: never push to `main`; [Conventional Commits][conventional-commits]; [ESLint][eslint] + [commitlint][commitlint] + architecture tests gate every change.
- **Ports & adapters**: UI imports `@ajh/ui` primitives and service hooks, never `window.api` directly; design-system tokens (`text-brand`, motion tokens) over hardcoded values.
- **Backend owns business logic**: Rust-first; the renderer is a thin client.
- See **[CLAUDE.md](../CLAUDE.md)** for the enforced rules and **[PATTERNS.md](PATTERNS.md)** for the patterns.

### Knowledge base & AI agent system

This repo ships a knowledge base under [docs/knowledge/](knowledge/): domain notes plus **architecture decision records** ([ADRs](knowledge/decision-records/)), plus a Claude Code agent system under `.claude/` (a write-capable **author** + an independent **critic** per domain, plus commands). When in doubt about _why_ something is built a certain way, the ADRs are the fastest answer.

For a **visual walkthrough** of the agent system (the fleet map, how a prompt is routed to an agent, the author→critic pipeline, and a with/without-agents comparison), open the interactive [Agent System page](https://aijobhunter.app/agent-system).

A [graphify](https://pypi.org/project/graphifyy/) knowledge graph (`graphify-out/`) can also be queried directly or wired as an **optional, opt-in** local MCP server; see [Optional: Knowledge-Graph MCP (graphify)](#optional-knowledge-graph-mcp-graphify) below.

---

## Environment and Config

No `.env` files are needed. The app uses:

- **OS keychain** for secrets (API keys, board credentials)
- **SQLite** (local file) for all application data
- **Tauri conf** (`apps/desktop/src-tauri/tauri.conf.json`) for app metadata

If you need to override the Ollama host (e.g. remote Ollama):

```
Settings → AI → Ollama Host → http://your-host:11434
```

---

## Database

Storage is a set of **per-domain [SQLite][sqlite] files** (rusqlite, bundled) in the OS
app data directory — there is no single `app.db` and no separate vector store. The main
files include `documents.db` (imported documents **plus** embedding vectors — the
`vectors`, `posting_vectors`, `match_scores` tables), `jobs.db`, `applications.db`,
`ai_generations.db`, `job_preferences.db`, `contact_profile.db`, `referrals.db`,
`achievement_facts.db`, `pipeline_cache.db`, and `pipeline_runs.db`.

App-data directory per OS (rooted at your home directory, `<HOME>`):

- **Windows**: `<HOME>\AppData\Roaming\com.ajh.desktop\`
- **macOS**: `<HOME>/Library/Application Support/com.ajh.desktop/`
- **Linux**: `<HOME>/.local/share/com.ajh.desktop/`

Embedding vectors live in the `vectors` table of `documents.db` and cosine similarity
runs in-process in Rust — **no LanceDB, no `vectors/` directory**. To reset dev state,
delete the `*.db` files in that directory and restart the app.

Two offline evaluation entry points, one per half of "is a deeper pipeline worth it":

```bash
node scripts/dump-run-metrics.mjs --help   # depth A/B over your own recorded runs
cargo test --test eval -- --nocapture      # validator precision/recall on fixtures
```

Both print their own contract — requirements, defaults, caveats and privacy posture live
in the file headers (`scripts/dump-run-metrics.mjs`, `apps/desktop/src-tauri/tests/eval.rs`)
and in `--help`, which is where they stay current.

### Migrations and stale dev DBs

Each store owns its own migration list and tracks progress with `PRAGMA user_version`
(runner: `apps/desktop/src-tauri/src/db.rs`, `run_migrations`). Migrations are numbered
`1..N` in list order, each applied inside one transaction together with its version bump,
so a failure rolls back wholesale rather than leaving a half-applied schema. (One
exception to "each store owns its list": `ApplicationStore::backfill_from_generations`
in `apps/desktop/src-tauri/src/applications/migrations.rs` opens `ai_generations.db` and writes
its schema — an unversioned second writer, guarded by its own idempotent
`column_exists` checks rather than by `user_version`.)

Most migrations are additive `ALTER TABLE … ADD COLUMN … NOT NULL DEFAULT` and upgrade an
existing dev DB in place, so **the normal case needs no action** — just start the app.
Not all of them are additive, though: `job_preferences` rebuilds its table to drop four
columns, `ai_generations` DELETEs duplicate rows before creating its unique job-url index,
and `documents` backfills. Two situations need a manual reset:

- your dev DB was written by a **newer** branch than the one you are on — `user_version`
  is ahead of the migration list, so nothing pending runs;
- **migration index collision.** The runner skips any migration whose 1-based index is
  `<= user_version` (`db.rs`, `if current >= version { continue; }`). So if you switch to a
  branch that edited a migration in place, or inserted one in the middle of the list, the
  index it now occupies has already been marked applied — its body never runs, on this DB,
  ever. Nothing fails at startup; you get a `no such column` (or a missing index) at
  runtime, whenever the first query touching that schema fires.

Fix either by deleting the affected `*.db` (plus its `-wal`/`-shm` sidecars) in the
app-data directory and restarting. Recent example: apply-by-email draft persistence
(PR #894) appended `add_email_draft` to `ai_generations.db`, taking that store to
`user_version = 7`. Appending is always safe; editing or inserting is what bites.

---

## Commit Hooks

[Husky][husky] runs on `git commit`:

1. [lint-staged][lint-staged] — [ESLint][eslint] + [Prettier][prettier] on staged files
2. [commitlint][commitlint] — validates commit message format

If a commit is rejected, check the terminal output for the specific lint error. Never use `--no-verify`.

---

## Deterministic Review Tooling

The Stop review-gate runs **Tier-0 structural linters** to catch regressions before human review:

```bash
pnpm scan:rules              # ast-grep structural rules from .claude/review-rules/*.yml
```

These rules are zero-false-positive and **mandatory** — the repo must always scan clean. A rule that fires on `main` is either a real regression (fix the code) or a bad rule (disable/refine in the rule's YAML under `.claude/review-rules/*.yml`). Rules check for unsafe patterns (environment variables outside platform modules, Result-to-string conversions, GC infinity bugs in queries, etc.) — see `.claude/review-rules/*.yml` for the full catalog.

For **secret scanning** during local review (before push), install [gitleaks](https://github.com/gitleaks/gitleaks):

```bash
winget install gitleaks              # Windows
brew install gitleaks                # macOS
apt install gitleaks                 # Linux (Debian/Ubuntu)
scoop install gitleaks               # Windows (alternative)
```

Then run `gitleaks detect --source . -v` in the repo root to catch hardcoded credentials, API keys, etc. The reviewer falls back to a grep-based scan if gitleaks is absent.

### Pre-push deterministic gate

A deterministic review runs immediately before each push (LLM review was removed 2026-08-11; see CLAUDE.md Review gates). The gate has **two layers** (run sequentially, cheapest first, short-circuiting on the first blocking layer):

1. **Cache fast-path** — hunks already reviewed by a prior Stop gate pass through in <1s
2. **ast-grep deterministic scan** — structural rules from `.claude/review-rules/` (zero false-positives); any HIGH/CRITICAL finding **blocks the push immediately**

**(Removed)** — Layer 3 (One Sonnet schema-1 review in RATCHET warn mode, with REVIEW_MODE environment variable) was the pre-push LLM review, removed per owner decision. LLM review now happens at pre-PR via the internal agent chain and CodeRabbit on demand; the automatic CI AI-review gate was retired on 2026-09-22 (ADR-0008).

**Escape hatches:**

- `REVIEW_SKIP=1 git push` — skips the local Stop gate review but is **audited** in `.claude/.review-metrics.jsonl` (preferred over `--no-verify`, which hides the audit trail)
- `AJH_SKIP_CARGO_TEST=1` — skip `cargo test` only (legacy Windows `STATUS_ENTRYPOINT_NOT_FOUND` DLL fault; fixed in build.rs via delay-load comctl32; CI is authoritative). Use this escape hatch only on hosts without the fix.
- `--no-verify` — unsafe; bypasses entire hook but leaves no audit trail

The hook flows: `CHANGED` files → `RANGES` per commit → deterministic scanning (ast-grep Tier-0, fmt/clippy/tests/deny/drift). If a violation is found, the push fails; `REVIEW_SKIP=1` allows the push and logs it. AI review happens later at pre-PR via internal agent chain + CodeRabbit + CI.

---

## Optional: Knowledge-Graph MCP (graphify)

[graphify](https://pypi.org/project/graphifyy/) builds a queryable knowledge graph of the codebase under `graphify-out/`. It can also run as a local [MCP](https://modelcontextprotocol.io) server, exposing `query` / `explain` / `path` retrieval to AI dev tools (Claude Code, etc.) — usually far cheaper than grepping raw files.

It is **opt-in and per-developer**: the active `.mcp.json` is gitignored (it's your personal MCP config), so nothing is forced on contributors who don't use it. To enable it:

```bash
# 1. Add the `mcp` dependency to graphify's environment (absent by default)
uv tool install --with mcp graphifyy

# 2. Build the graph (AST-only — no API cost)
graphify update .

# 3. Register the server in your own MCP config, then restart your AI tool
cp .mcp.json.example .mcp.json
```

`.mcp.json` registers the graphify MCP server. See `.mcp.json.example` (`mcpServers.graphify` key) for the exact command and arguments. Skip this entirely if you don't use graphify — nothing else depends on it.

## Code Intelligence: Codegraph

[codegraph](https://github.com/seachicken/codegraph) builds a structural SQLite knowledge graph (`.codegraph/`) synced via file watcher. Queries are zero-token and answer "who calls X", "what breaks if I change Y", or "what does this impact". MCP tool `codegraph_explore` returns verbatim source + call graph; CLI tools `codegraph callers|callees|impact|query` let you explore offline.

Use codegraph FIRST for structural questions (calls, dependencies, impact). Use graphify SECOND for semantic questions (rationale, why, cross-file meaning).

To use it:

```bash
# codegraph auto-syncs on file changes; just query it
codegraph callers "FunctionName"           # who calls this
codegraph callees "FunctionName"           # what does it call
codegraph impact apps/desktop/src/foo.rs   # what depends on this file
codegraph query "pattern"                  # search symbols
codegraph sync                             # manual sync if needed
```

In Claude Code: use the MCP tool `codegraph_explore` with a natural-language question or symbol names. Returns the verbatim source of relevant symbols, grouped by file, plus the call path among them.

---

## Common Issues

### "cargo: command not found"

Rust is not installed or not in PATH. Run:

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
source ~/.cargo/env  # or restart terminal
```

### "VCRUNTIME140.dll not found" (Windows)

Install Visual C++ Redistributables:

```powershell
winget install Microsoft.VCRedist.2015+.x64
```

### "Ollama connection refused"

Ollama is not running. Start it:

```bash
ollama serve
# or on Windows: check system tray for Ollama icon
```

### "pnpm: command not found"

```bash
npm install -g pnpm
```

### Build fails with TypeScript errors

```bash
pnpm clean && pnpm install && pnpm build
```

### Tauri build fails (Windows)

Ensure WebView2 is installed and run from a terminal with admin privileges if needed. Check `apps/desktop/src-tauri/` for any Rust-specific issues with `cargo check`.

---

## IDE Setup

### VS Code (Recommended)

Install extensions:

- **rust-analyzer** — Rust language support
- **Tailwind CSS IntelliSense** — class autocomplete
- **ESLint** — inline lint feedback
- **Prettier** — format on save

Workspace settings (`.vscode/settings.json`):

```json
{
  "editor.formatOnSave": true,
  "editor.defaultFormatter": "esbenp.prettier-vscode",
  "[rust]": {
    "editor.defaultFormatter": "rust-lang.rust-analyzer"
  },
  "typescript.tsdk": "node_modules/typescript/lib"
}
```

### JetBrains (WebStorm / RustRover)

- Enable [ESLint][eslint] in `Preferences → Languages → JavaScript → Code Quality Tools → ESLint`
- Enable [Prettier][prettier] as formatter on save
- Use RustRover or IntelliJ + Rust plugin for `src-tauri/`

[tauri]: https://tauri.app
[react]: https://react.dev
[rust]: https://www.rust-lang.org
[typescript]: https://www.typescriptlang.org
[tanstack-query]: https://tanstack.com/query
[zustand]: https://github.com/pmndrs/zustand
[tailwindcss]: https://tailwindcss.com
[motion-react]: https://motion.dev
[vite]: https://vite.dev
[turborepo]: https://turborepo.com
[rusqlite]: https://github.com/rusqlite/rusqlite
[chromiumoxide]: https://github.com/mattsse/chromiumoxide
[docx-rs]: https://github.com/bokuweb/docx-rs
[zod]: https://zod.dev
[conventional-commits]: https://www.conventionalcommits.org
[pnpm]: https://pnpm.io
[ollama]: https://ollama.com
[tanstack-router]: https://tanstack.com/router
[sqlite]: https://www.sqlite.org
[husky]: https://typicode.github.io/husky
[lint-staged]: https://github.com/lint-staged/lint-staged
[eslint]: https://eslint.org
[prettier]: https://prettier.io
[commitlint]: https://commitlint.js.org
