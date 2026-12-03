# Architecture — AI Job Hunter

Last updated: 2026-12-03

## High-Level Overview

AI Job Hunter is a **local-first desktop application** built on [Tauri][tauri] 2. There is no cloud backend and no remote database; the only first-party egress is opt-out crash reporting (see ADR 0005). Every computation — AI inference, web scraping, vector search, document parsing — runs on the user's machine.

The architecture follows a **ports-and-adapters** model: the [React][react] renderer communicates exclusively through typed IPC contracts, and the [Rust][rust] core handles everything else — command routing plus the heavy work (scraping, document processing, embeddings) natively, without a separate process.

---

## System Architecture

```mermaid
graph TB
    subgraph Renderer["Renderer Process (React)"]
        Router["TanStack Router\n(file-based routes)"]
        Services["Service Hooks\n(React Query + IPC)"]
        Stores["Zustand Stores\n(UI client state)"]
        UILib["@ajh/ui\n(component library)"]
    end

    subgraph Tauri["Tauri Core (Rust)"]
        Commands["IPC Commands\n(one namespace per domain)"]
        Keychain["OS Keychain\n(credentials)"]
        Updater["Auto-Updater"]
        Window["Window / Tray / Menu"]
    end

    subgraph RustModules["Rust Modules (in-process)"]
        Scraping["scraping/\n(chromiumoxide, 18+ boards)"]
        Documents["documents/\n(extraction, SQLite, vectors)"]
        AiProvider["commands/ai_provider\n(Ollama + cloud providers)"]
        Jobs["jobs/\n(SQLite-backed JobTracker)"]
        Autopilot["autopilot/\n(workflow + scheduler)"]
    end

    subgraph Shared["Shared Infra (composed by every module)"]
        Config["platform::config\n(env + paths)"]
        Net["net::http\n(pooled rustls client)"]
        Err["error::AppError"]
        Obs["observability::Span"]
    end

    subgraph External["External (local + network)"]
        Ollama["Ollama\n(chat + embeddings)"]
        Cloud["Cloud Providers\n(OpenAI / Anthropic / Gemini)"]
        SQLite["SQLite\n(rusqlite, bundled)"]
        Browser["Chromium\n(scraping / login)"]
    end

    Router --> Services
    Services --> Commands
    Commands --> Scraping
    Commands --> Documents
    Commands --> AiProvider
    Commands --> Jobs
    Commands --> Autopilot
    AiProvider --> Ollama
    AiProvider --> Cloud
    Documents --> SQLite
    Documents --> Ollama
    Jobs --> SQLite
    Scraping --> Browser
    Commands --> Keychain
    Commands --> Updater
    AiProvider --> Net
    Scraping --> Net
    AiProvider --> Obs
    Scraping --> Config
```

---

## Component Breakdown

### `apps/desktop` — Desktop Shell

The Tauri app is split into two processes:

**Rust core (`src-tauri/`)** — thin orchestration layer:

| Module                                              | Responsibility                                                                                                                                                                                     |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `commands/`                                         | IPC endpoint handlers; routes invocations to the appropriate runtime                                                                                                                               |
| `platform::config`                                  | **Sole owner** of env vars + data-dir / filesystem path resolution                                                                                                                                 |
| `net::http`                                         | **Sole owner** of `reqwest::Client` construction — one pooled rustls client; per-request timeouts                                                                                                  |
| `error` (`AppError`)                                | Unified typed error hierarchy (`AppResult`); serializes to its message string                                                                                                                      |
| `observability`                                     | Shared timed trace `Span`s (`→`/`←` + duration) for AI, scraping, autopilot                                                                                                                        |
| `scraping/`                                         | Board scrapers (chromiumoxide for browser boards, HTTP for API boards) via a single `SCRAPERS` registry + `Scraper` trait                                                                          |
| `documents/`                                        | Document import, OCR dispatch, [SQLite][sqlite] storage                                                                                                                                            |
| `jobs/`                                             | Job tracker state machine (queued → running → done/failed)                                                                                                                                         |
| `credentials/`                                      | OS keychain — AI provider keys (`ai:*`) + `credentials_available` encryption-check; board login uses the separate `boards.*`/`linkedin.*` session-auth path                                        |
| `autopilot/`                                        | Job-discovery agent + step scheduler (finds → ranks → notifies; the user tailors & applies); `run_status` + crash reconciliation                                                                   |
| `tray/`                                             | System-tray module — dynamic "New jobs: N" + "Pause all autopilots" (L3 entrypoint)                                                                                                                |
| `deeplink/`                                         | Deep-link guard — `ajh://autopilot/<id>` validated against strict allowlist; OS scheme registered via `tauri-plugin-deep-link`                                                                     |
| `ai_generations/`                                   | Metadata tracking for generated documents                                                                                                                                                          |
| `export/`                                           | DOCX/PDF rendering — PDF via Typst (`export/typst_engine/`), DOCX via docx-rs (`export/docx/`)                                                                                                     |
| `updater/`                                          | Auto-update state (check, download, install)                                                                                                                                                       |
| `browser/`                                          | System browser detection and launch                                                                                                                                                                |
| `data_store.rs`                                     | `DataStore` trait (export/import) implemented by every persistent store                                                                                                                            |
| `commands/data.rs`                                  | Full backup/restore — one versioned bundle across all stores                                                                                                                                       |
| `commands/nearby_companies.rs`, `company_contacts/` | Nearby-company search (`/companies` route) and the saved `company_contacts` store (incl. `research/`, the per-company research behind the company page); a `DataStore` with backup, sync and reset |

**[React][react] renderer (`src/renderer/`)** — feature-scoped UI:

| Directory            | Responsibility                                                           |
| -------------------- | ------------------------------------------------------------------------ |
| `routes/`            | [TanStack Router][tanstack-router] file-based pages                      |
| `features/`          | Feature-scoped component trees (never cross-import)                      |
| `services/`          | [TanStack Query][tanstack-query] hooks wrapping every IPC namespace      |
| `lib/`               | Pure utilities: motion tokens, i18n, state machine, `cn()`               |
| `store/`             | [Zustand][zustand] stores for persistent UI state                        |
| `providers/`         | React context providers (AppClient, Capability, PerformanceMode)         |
| `hooks/`             | Shared React hooks (`useMachine`, `useMouseParallax`)                    |
| `components/layout/` | Sidebar, Titlebar, StatusBar, PageShell, AppSplash (in-app boot overlay) |

### `apps/extension` — Browser Extension

MV3 extension (Chrome Web Store + Firefox AMO) for one-click job import: captures the current tab's job posting and sends it to the desktop app over a private loopback WebSocket (mutual HMAC handshake, no account, no remote backend). Also offers opt-in **assisted autofill** (off by default) that fills matching empty form fields from the user's saved Contact Profile, fetched fresh over the same loopback connection and never persisted in the browser. The desktop half (bridge server, parser, Applications store) lives in `apps/desktop/src-tauri/src/extension_bridge/`; the wire protocol is shared via `packages/shared/src/ipc/extension-protocol.ts`. See `apps/extension/README.md`.

### `apps/landing` — Marketing Site

[Next.js 16](https://nextjs.org) static export (no server runtime, published to GitHub Pages) — landing page, feature descriptions, and SEO-friendly public content. Built with `output: 'export'` and no dynamic route handlers (see ADR-0018). Hot-links to app downloads and social channels.

---

### `packages/shared` — Contract Layer

The single source of truth for renderer ↔ Rust communication:

```
packages/shared/src/
├── ipc/
│   ├── contracts/               # one typed namespace module per IPC domain, re-exported via index.ts
│   ├── extension-protocol.ts    # browser-extension wire protocol
│   └── extension-protocol-constants.ts
├── schemas/                # Zod validation schemas
├── types/                  # JobRecord, DocumentRecord, MatchScore, etc.
├── events/                 # shared event-bus types
├── language-detection.ts   # franc.js language detection
├── ai-models.ts            # Model registry per provider
└── utils.ts
```

---

### `packages/ui` — Component Library (`@ajh/ui`)

A standalone [React][react] component library with no routing, IPC, or state management dependencies. Consumed only from the renderer.

### `packages/translations` — i18n Singleton (`@ajh/translations`)

Portable i18next package: owns the generic i18next initialization (LanguageDetector, initReactI18next, en/de resource bundles), re-exports `useTranslation` / `TFunction` / default `i18n` instance. Browser-guarded localStorage initial-language read. Zero app-specific or IPC imports inside the package. Co-locates i18next-cli config and extraction tooling (input points back at the renderer; acceptable since the translation strings belong to the app). The renderer uses a thin shim (`@/i18n`) that imports the i18n instance, attaches the `languageChanged → getClient().system.setLocale(lng)` listener, and re-exports — this decouples app-coupled listener logic from the portable package. See PATTERNS.md §9 for the canonical import path.

### `packages/prompts` — Prompt Templates

Pure-TypeScript AI prompt templates (zero dependencies). Builds prompt strings and repairs model output; it never calls an LLM or the network. Imported by the renderer's generation helpers.

It is **provider-aware** and **locale-driven**:

- **`provider/index.ts`** — `ProviderProfile` (`{ kind: 'ollama' | 'cloud' | 'cli', model?, contextWindow?, sizeHint? }`) and `resolveProfile()`. Every builder accepts this **additively** (a legacy `'large' | 'medium' | 'small'` tier string still works). It picks prompt **depth** (`brief` / `full` / `task` brief), schema variant, and truncation budget per provider class: ollama → shortest imperative prompts + compact schema + aggressive truncation; cloud → full multi-perspective prompt + rich schema + minimal truncation; cli agents → a self-verifying **task brief** with explicit acceptance checks. Native structured output is decided per-request by the Rust provider layer (`complete_structured`), not modelled in `ProviderProfile`.
- **`locale/`** — section-header lexicons, resume conventions (headers + date format), and per-locale token factors. All market behaviour follows the **job-ad's detected locale**, not a fixed US/German style.
- **Modular folders** — every concern (`analyze/`, `generate/`, `context-manager/`, `provider/`, `locale/`, `workspace/`) is a folder with an `index.ts` barrel (the `@ajh/prompts/<name>` subpath entry) plus focused submodules and a colocated test. `context-manager/model-size.ts` parses a model's parameter size generically from its tag and defaults unknown local models to the smaller/safer prompt; CLI-agent / hosted model names (sonnet/opus/haiku/codex/gpt/claude/gemini) are treated as capable.
- **Validators** (`validateAndRepair`, `validateMetadata`) remain the universal fallback for every provider.

### `packages/test-ids` — Test-ID Constants (`@ajh/test-ids`)

Centralized, feature-namespaced `TEST_IDS` constant map mirroring translation-key structure: `TEST_IDS.<feature>.<name>` ↔ `t('<feature>.<name>')`. Consumed as a production dependency by both components (for `data-testid` attributes) and tests (for queries), ensuring test IDs cannot drift between a component's implementation and its test suite. See `packages/test-ids/src/test-ids.ts`.

> The heavy work (scraping, document extraction, AI generation, embeddings) runs natively in the Rust core under `apps/desktop/src-tauri/` — see the Component Breakdown above. Earlier Node packages (`@ajh/core`, `@ajh/ai`, `@ajh/data`, `@ajh/workers`) implemented this for a now-removed sidecar and have been deleted.

---

## Data Flow

### AI Generation Request

```mermaid
sequenceDiagram
    participant UI as React UI
    participant SH as Service Hook
    participant IPC as Tauri IPC
    participant Cmd as Rust Command
    participant AI as AI Runtime
    participant LLM as LLM (Ollama/Cloud)

    UI->>SH: useAiGenerate(config)
    SH->>IPC: appClient.ai.generate(req)
    IPC->>Cmd: invoke("ai_generate", payload)
    Cmd->>AI: route to provider
    AI->>LLM: POST /api/chat (stream)
    LLM-->>AI: SSE chunks
    AI-->>Cmd: delta tokens
    Cmd-->>IPC: emit("ai:stream", {delta, done})
    IPC-->>SH: onStream callback
    SH-->>UI: append delta to output
    UI->>UI: re-render StreamingText
```

### Document Import Pipeline

```mermaid
sequenceDiagram
    participant UI as React UI
    participant IPC as Tauri IPC
    participant Doc as Documents Module
    participant OCR as OCR Worker
    participant Chunk as Chunk Worker
    participant Embed as Embed Worker
    participant DB as SQLite (documents.db)

    UI->>IPC: documents.import(filePath)
    IPC->>Doc: detect format (PDF/DOCX/TXT/image)
    Doc->>OCR: if image → Tesseract.js
    OCR-->>Doc: extracted text
    Doc->>DB: insert document record (SQLite)
    Doc->>Chunk: split text into chunks
    Chunk-->>Doc: chunk array
    Doc->>Embed: vectorize chunks (Ollama)
    Embed-->>Doc: float32[] vectors
    Doc->>DB: upsert vectors (SQLite documents.db)
    Doc-->>IPC: DocumentRecord
    IPC-->>UI: success + document metadata
```

### Semantic Similarity Scoring

The **semantic scoring** component is an **optional, opt-in (default OFF)** half of a match score. When enabled, the app computes embedding-based cosine similarity between a résumé and a job posting, blending it with ATS/keyword coverage. See `docs/CONTEXT.md` ("Semantic scoring") for the definition and `apps/desktop/src-tauri/src/commands/match_resume.rs` (the `match_resume` command) for the implementation.

- Embeddings are vectorized locally (Ollama) or via a cloud provider (OpenAI, Gemini) — Anthropic has no embeddings API.
- Vectors are cached in the `posting_vectors` table (self-invalidating on space/text change).
- Match-score results are cached in `match_scores` (composite PK encodes formula version, space, semantic flag, text hash).
- **The removed Cmd+K hybrid search surface is gone.** Semantic scoring is now tied to opt-in Match Score calculation only, not a separate search UI.

### Autopilot Execution

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Queued: enable workflow
    Queued --> Running: scheduler fires
    Running --> Paused: user pauses
    Paused --> Running: user resumes
    Running --> Completed: all steps done
    Running --> Failed: unrecoverable error
    Completed --> Queued: next schedule interval
    Failed --> Queued: manual retry
```

---

## IPC Contract Model

Every renderer ↔ Rust interaction is defined in `packages/shared/src/ipc/contracts/`. The pattern:

```typescript
// packages/shared/src/ipc/contracts/ai.ts
export interface AiContract {
  generate(req: GenerateRequest): Promise<GenerateResponse>;
  listModels(): Promise<ModelInfo[]>;
  pullModel(name: string): Promise<void>;
  embed(text: string): Promise<number[]>;
  setProviderKey(provider: string, key: string): Promise<void>;
  onStream(handler: (chunk: StreamChunk) => void): Unsubscribe;
}
```

The renderer accesses contracts exclusively through `AppClient`:

```typescript
// apps/desktop/src/renderer/lib/app-client/app-client.ts
const client = useAppClient();
const result = await client.ai.generate(req);
```

`AppClient` is backed by `createTauriInvokeClient()` in production, and `createMockClient()` in tests — making the UI completely portable.

---

## Database Schema

### SQLite (rusqlite)

The app uses **rusqlite** (`Cargo.toml`: `rusqlite = "0.40"`, bundled) for local-first persistence. All SQL operations are Rust-native with in-process schema management: **in-code migrations in `apps/desktop/src-tauri/src/db.rs`** (each an `up` closure), applied transactionally and tracked via `PRAGMA user_version` — no `.sql` files, no `migrations/` dir. No ORM; direct `rusqlite::Connection` queries scoped by `db::open()` (L0 shared infra).

> **Illustrative, not authoritative.** The migrations named above are the only source of
> truth for the schema; entities below are a shape sketch and some have drifted from it
> (notably `jobs`, which in code is the background-task tracker, not a postings table —
> scraped postings live in the in-memory `PostingsCache`, and `interactions` is a JSON
> file rather than a table). Verify against `db.rs` and each store's `MIGRATIONS` before
> relying on any row here.

```mermaid
erDiagram
    documents {
        text id PK
        text name
        text path
        text format
        text language
        text content
        integer pageCount
        integer isDefault
        text createdAt
    }

    jobs {
        text id PK
        text boardId
        text title
        text company
        text location
        text url
        text description
        text salary
        text status
        text appliedAt
        text scrapedAt
    }

    interactions {
        text id PK
        text jobId FK
        text type
        text createdAt
    }

    ai_generations {
        text id PK
        text type
        text documentId FK
        text jobId FK
        text model
        text provider
        text content
        text createdAt
    }

    job_preferences {
        text id PK
        text query
        text location
        text boards
        text salary
        text createdAt
    }

    credentials {
        text id PK
        text board
        text username
        text createdAt
    }

    jobs ||--o{ interactions : "has"
    jobs ||--o{ ai_generations : "generates"
    documents ||--o{ ai_generations : "uses"
```

### Embedding vectors (SQLite)

Vectors live in `documents.db` — there is **no LanceDB and no `vectors/` directory**;
cosine similarity runs in-process in Rust:

| Table             | Holds                                                   |
| ----------------- | ------------------------------------------------------- |
| `vectors`         | résumé / document embeddings (keyed by embedding space) |
| `posting_vectors` | cached job-posting embeddings (ADR-017)                 |
| `match_scores`    | cached match-score results (ADR-017)                    |

---

## Key Design Decisions

### 1. Local-First Architecture

All data lives on the user's machine — per-domain [SQLite][sqlite] files (vectors included) and the OS credential keychain. No account signup, no cloud sync. This is a deliberate product decision: the target user is privacy-conscious and may be searching confidentially.

### 2. IPC Contract as Single Source of Truth

`packages/shared` is the only place where renderer ↔ Rust interaction is defined. This prevents drift between frontend expectations and backend implementation, and enables mock-based testing without Tauri.

### 3. Ports & Adapters for AppClient

The renderer never calls `window.__TAURI_INVOKE__` directly. It uses `AppClient` which can be swapped to a mock, enabling UI-only development (`pnpm dev:frontend`) and [Vitest][vitest] tests without the full [Tauri][tauri] runtime.

### 4. Native Rust Runtimes

Heavy work (scraping, OCR, embeddings) runs natively in the [Rust][rust] core on [Tauri][tauri]'s async runtime and [Tokio][tokio] tasks — there is no separate Node.js process. Long operations are spawned as background tasks so they don't block command handling, and OCR runs in the renderer via Tesseract.js (its own Web Worker).

### 5. Streaming as First-Class Concern

AI generation, scraping progress, and autopilot step events all use Tauri's `emit` mechanism to push server-sent events to the renderer. This drives a reactive UI without polling.

### 6. Feature-Scoped Components

The renderer uses a `features/` directory where each feature owns its components and can only import from `packages/ui`, `services/`, and `lib/`. Cross-feature imports are ESLint-forbidden, keeping boundaries explicit.

### 7. Minimal State Machine Library

Rather than XState, the app uses a micro state machine implementation (`lib/machine/machine.ts`, ~80 lines) with a `useMachine` hook. This keeps bundle size minimal and the mental model simple for flows with ≤ 10 states.

### 8. Uniform Data Layer + Backup/Restore

Every persistent store (documents, AI generations, job preferences, autopilots, interactions) is store-per-domain and implements a single `DataStore` trait (`data_store.rs`): `export() -> Value` and `import(&Value)` with REPLACE semantics. `commands/data.rs` assembles one versioned bundle (`{ version, exportedAt, stores }`) for backup and restores it on import. Secrets (OS-keychain credentials), ephemeral caches, and the transient job log are intentionally excluded. **Cloud sync is deferred** — there is no remote backend; this bundle and trait are the substrate a future sync feature would build on.

### 9. Shared Platform Infrastructure

The Rust core composes a small set of **single-owner** infrastructure modules instead of re-rolling cross-cutting logic per feature: `platform::config` (env + paths), `net::http` (one pooled rustls client; per-request timeouts), `error::AppError` / `AppResult` (typed errors that serialize to their message string), and `observability::Span` (timed `→`/`←` trace logging). Expandable subsystems use registries that derive dispatch + catalogs from one list via traits — `commands::ai_provider` (`ProviderId` → `resolve`), `scraping::boards` (`SCRAPERS`). A versioned architecture test (`apps/desktop/src-tauri/tests/architecture.rs`, run by CI) keeps ownership intact — e.g. `#[tauri::command]` only in the shell layer, `std::env::var` only in `platform/**`, `reqwest::Client::new/builder` only in `net/http.rs`, no `Result<_, String>` outside `error.rs`, and no upward cross-layer imports. Paginated scrapers isolate per-page failures (partial results instead of aborting the board). See [PATTERNS.md](PATTERNS.md) §13 for the principles and module-ownership table, and [architecture-rules.md](architecture-rules.md) for the layer model (L0–L3) and the enforced rules.

---

## External Integrations

All HTTP goes through the shared `net::http` client (rustls).

| Integration      | Protocol                                                            | Auth                         | Purpose                                 |
| ---------------- | ------------------------------------------------------------------- | ---------------------------- | --------------------------------------- |
| [Ollama][ollama] | HTTP (`net::http`, local)                                           | None (local)                 | Chat generation + embeddings            |
| OpenAI           | HTTPS (REST)                                                        | API key (keychain)           | Cloud generation fallback               |
| Anthropic        | HTTPS (REST)                                                        | API key (keychain)           | Extended + adaptive thinking generation |
| Google Gemini    | HTTPS (REST)                                                        | API key (keychain)           | Multilingual generation                 |
| LM Studio        | HTTP (OpenAI-compatible)                                            | Optional                     | Local cloud-replacement                 |
| Job boards (20)  | [chromiumoxide][chromiumoxide] (browser) / `net::http` (API boards) | Board credentials (keychain) | Scraping                                |
| OS Keychain      | Tauri plugin                                                        | OS auth                      | Credential encryption                   |

---

## Package Dependency Rules

```mermaid
graph TD
    Renderer["apps/desktop renderer"]
    Shared["packages/shared"]
    UI["packages/ui"]
    Prompts["packages/prompts"]
    Translations["packages/translations"]
    TestIds["packages/test-ids"]

    Renderer --> Shared
    Renderer --> UI
    Renderer --> Prompts
    Renderer --> Translations
    Renderer --> TestIds
    UI --> Shared
    UI --> TestIds

    style Renderer fill:#4f46e5,color:#fff
    style UI fill:#7c3aed,color:#fff
    style Shared fill:#0f766e,color:#fff
    style Translations fill:#7c3aed,color:#fff
    style TestIds fill:#b91c1c,color:#fff
```

**Hard rules:**

- `packages/shared` — no [React][react], no Node APIs, no UI
- `packages/ui` — no [Zustand][zustand], no IPC, no routing
- `packages/prompts` — no UI, no `window`
- `packages/translations` — i18next singleton + adapters; no app-specific or IPC imports
- `packages/test-ids` — pure string constants only; no React, no Node, no test-framework imports
- The renderer imports only `@ajh/shared`, `@ajh/ui`, `@ajh/prompts`, `@ajh/translations`, `@ajh/test-ids`

[tauri]: https://tauri.app
[react]: https://react.dev
[rust]: https://www.rust-lang.org
[tokio]: https://tokio.rs
[sqlite]: https://www.sqlite.org
[zustand]: https://github.com/pmndrs/zustand
[tanstack-router]: https://tanstack.com/router
[tanstack-query]: https://tanstack.com/query
[chromiumoxide]: https://github.com/mattsse/chromiumoxide
[vitest]: https://vitest.dev
[ollama]: https://ollama.com
