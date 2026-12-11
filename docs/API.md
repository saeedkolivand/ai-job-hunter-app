<!-- GENERATED FILE — DO NOT EDIT.
     Source: packages/shared/src/ipc/contracts/*.ts · Generator: scripts/gen-api-docs.mjs
     Change the contracts (signatures live in the code, prose lives in TSDoc on the
     contract members) then run `pnpm gen:api`. CI fails on a stale copy. -->

# IPC API Reference

Every renderer ↔ Rust call is a typed contract in `packages/shared/src/ipc/contracts`, and this page is
generated from those contracts. A method that is documented here exists; one that is not,
does not. Methods with no description have no TSDoc on the contract yet — add it next to
the signature, not here.

The renderer reaches the shell exclusively through `AppClient`
(`createTauriInvokeClient()` in `apps/desktop/src/tauri-client/index.ts`), consumed via the
React Query service hooks in `apps/desktop/src/renderer/services/`.

> **Never call `window.__TAURI_INVOKE__` directly.** Use the service hooks.

## Transport

| Direction       | Mechanism                      | Description                |
| --------------- | ------------------------------ | -------------------------- |
| Renderer → Rust | `tauri.invoke(cmd, payload)`   | Request/response (promise) |
| Rust → Renderer | `tauri.listen(event, handler)` | Push events (subscription) |

A subscription method (`onX(handler)`) returns its own unsubscribe function.

Renderer protocol version: `1.1.0` (`PROTOCOL_VERSION`, `packages/shared/src/ipc/contracts/index.ts`).
It must match `system.getProtocolVersion()` from the shell; a mismatch means a
partially-updated install.

Adding a capability is a five-step change — contract, Rust command, `tauri-client`,
service hook, query key — see `AGENTS.md` rule 14.

## Namespaces

| Namespace                               | Methods | Summary                                                                                                                                |
| --------------------------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| [`achievementFacts`](#achievementfacts) | 3       |                                                                                                                                        |
| [`ai`](#ai)                             | 31      |                                                                                                                                        |
| [`aiGenerations`](#aigenerations)       | 5       |                                                                                                                                        |
| [`applications`](#applications)         | 10      | Application-tracking capability (ADR 0001).                                                                                            |
| [`autopilot`](#autopilot)               | 14      | Job-discovery agent:                                                                                                                   |
| [`boards`](#boards)                     | 7       |                                                                                                                                        |
| [`cliAgents`](#cliagents)               | 3       |                                                                                                                                        |
| [`companyContacts`](#companycontacts)   | 7       | Company-contacts namespace:                                                                                                            |
| [`companyOverview`](#companyoverview)   | 2       | Company-overview namespace:                                                                                                            |
| [`companyResearch`](#companyresearch)   | 3       | Company-research namespace:                                                                                                            |
| [`contactProfile`](#contactprofile)     | 3       | The candidate's stored contact fields (name, email, phone, location, LinkedIn, GitHub, website, custom links), localized per language. |
| [`credentials`](#credentials)           | 1       |                                                                                                                                        |
| [`data`](#data)                         | 2       | Full app-data backup & restore (all persistent stores).                                                                                |
| [`dedup`](#dedup)                       | 1       | Cross-board dedup (ADR-029):                                                                                                           |
| [`dialog`](#dialog)                     | 1       |                                                                                                                                        |
| [`discovery`](#discovery)               | 3       | Discovery namespace (ADR-030 §f):                                                                                                      |
| [`documents`](#documents)               | 11      |                                                                                                                                        |
| [`emailWatch`](#emailwatch)             | 6       |                                                                                                                                        |
| [`export`](#export)                     | 1       |                                                                                                                                        |
| [`extensionBridge`](#extensionbridge)   | 9       |                                                                                                                                        |
| [`geocode`](#geocode)                   | 1       |                                                                                                                                        |
| [`github`](#github)                     | 1       |                                                                                                                                        |
| [`help`](#help)                         | 1       |                                                                                                                                        |
| [`insights`](#insights)                 | 1       |                                                                                                                                        |
| [`jobPreferences`](#jobpreferences)     | 5       |                                                                                                                                        |
| [`jobs`](#jobs)                         | 5       |                                                                                                                                        |
| [`linkedin`](#linkedin)                 | 6       |                                                                                                                                        |
| [`match`](#match)                       | 7       |                                                                                                                                        |
| [`menu`](#menu)                         | 3       |                                                                                                                                        |
| [`nearbyCompanies`](#nearbycompanies)   | 1       | Nearby-companies namespace:                                                                                                            |
| [`notifications`](#notifications)       | 9       | Notification Center capability (Phase 2).                                                                                              |
| [`portablePrefs`](#portableprefs)       | 3       |                                                                                                                                        |
| [`privacy`](#privacy)                   | 5       |                                                                                                                                        |
| [`referrals`](#referrals)               | 3       |                                                                                                                                        |
| [`resume`](#resume)                     | 2       |                                                                                                                                        |
| [`resumePipeline`](#resumepipeline)     | 6       | The staged résumé pipeline — one fixed stage sequence; there is no depth choice.                                                       |
| [`scrape`](#scrape)                     | 11      |                                                                                                                                        |
| [`support`](#support)                   | 1       |                                                                                                                                        |
| [`sync`](#sync)                         | 4       |                                                                                                                                        |
| [`system`](#system)                     | 17      |                                                                                                                                        |
| [`updater`](#updater)                   | 5       |                                                                                                                                        |

## `achievementFacts`

Contract: `AchievementFactsContract` in `packages/shared/src/ipc/contracts/achievementFacts.ts`

### Methods — `achievementFacts`

- [`achievementFacts.list`](#achievementfactslist)
- [`achievementFacts.save`](#achievementfactssave)
- [`achievementFacts.remove`](#achievementfactsremove)

#### `achievementFacts.list`

```ts
list(): Promise<AchievementFact[]>;
```

All achievement facts, sorted by company, then title, then creation time.

#### `achievementFacts.save`

```ts
save(req: AchievementFactSaveRequest): Promise<AchievementFact>;
```

Create or update a fact, resolving to the stored record. Rejects a field over its cap, an empty company or text, an unknown `id`, or a new fact past the 200-fact limit.

#### `achievementFacts.remove`

```ts
remove(id: string): Promise<void>;
```

Permanently delete one achievement fact by id.

### Channels — `achievementFacts`

`ACHIEVEMENT_FACTS_CHANNELS` in `packages/shared/src/ipc/contracts/achievementFacts.ts`:

| Key      | Channel                   |
| -------- | ------------------------- |
| `list`   | `achievementFacts:list`   |
| `save`   | `achievementFacts:save`   |
| `remove` | `achievementFacts:remove` |

### Types — `achievementFacts`

Declared in `packages/shared/src/ipc/contracts/achievementFacts.ts`.

```ts
/**
 * A result the user supplied for one role (a company and job title), usually a
 * metric. Keyed by role, never by résumé: any résumé holding that role gets it.
 * Never written into a résumé's text.
 */
export interface AchievementFact {
  id: string;
  company: string;
  /** May be empty. */
  title: string;
  text: string;
  createdAt: number;
  updatedAt: number;
}

/**
 * Create or update one fact. The Rust store trims every field, strips control
 * characters, and enforces the caps (company and title at most 120 characters,
 * text at most 300; company (at least 2 characters) and text required; at most 200 facts in total).
 */
export interface AchievementFactSaveRequest {
  /** Absent → insert a new fact; present → overwrite that fact (an unknown id is an error). */
  id?: string;
  company: string;
  title: string;
  text: string;
}
```

---

## `ai`

Contract: `AiContract` in `packages/shared/src/ipc/contracts/ai.ts`

### Methods — `ai`

- [`ai.generate`](#aigenerate)
- [`ai.activeConfig`](#aiactiveconfig)
- [`ai.setActiveProvider`](#aisetactiveprovider)
- [`ai.setProviderSettings`](#aisetprovidersettings)
- [`ai.seedActiveConfig`](#aiseedactiveconfig)
- [`ai.stageOverrides`](#aistageoverrides)
- [`ai.setStageOverride`](#aisetstageoverride)
- [`ai.clearStageOverride`](#aiclearstageoverride)
- [`ai.searchSettings`](#aisearchsettings)
- [`ai.setSearchSettings`](#aisetsearchsettings)
- [`ai.generatePipeline`](#aigeneratepipeline)
- [`ai.onStream`](#aionstream)
- [`ai.listModels`](#ailistmodels)
- [`ai.inspectModel`](#aiinspectmodel)
- [`ai.researchCompany`](#airesearchcompany)
- [`ai.lookupSalary`](#ailookupsalary)
- [`ai.researchAnswer`](#airesearchanswer)
- [`ai.pullModel`](#aipullmodel)
- [`ai.unloadModel`](#aiunloadmodel)
- [`ai.embed`](#aiembed)
- [`ai.setProviderKey`](#aisetproviderkey)
- [`ai.removeProviderKey`](#airemoveproviderkey)
- [`ai.hasProviderKey`](#aihasproviderkey)
- [`ai.testProviderKey`](#aitestproviderkey)
- [`ai.listProviderModels`](#ailistprovidermodels)
- [`ai.modelCapabilities`](#aimodelcapabilities)
- [`ai.embeddingStatus`](#aiembeddingstatus)
- [`ai.setEmbeddingConfig`](#aisetembeddingconfig)
- [`ai.reembedAll`](#aireembedall)
- [`ai.indexStaleDocuments`](#aiindexstaledocuments)
- [`ai.spendSummary`](#aispendsummary)

#### `ai.generate`

```ts
generate(req: AiGenerateRequest): Promise<{ jobId: string }>;
```

Start a generation. Returns as soon as the job is queued; the content
arrives on `onStream`, keyed by the returned `jobId`.

The request shape is `AiGenerateRequestSchema` in
`packages/shared/src/schemas/index.ts` (code-generated into
`apps/desktop/src-tauri/src/ipc_contracts/ai.rs` by `pnpm gen:ipc`). Read
the schema for the field list — it is the source of truth and this doc
deliberately does not restate it.

Two fields whose behaviour does not follow from their types:

- **`intent`** — the caller declares what the generation is _for_; each
  provider adapter then picks its own sampling numbers
  (`AiProvider::sampling_profile` in
  `apps/desktop/src-tauri/src/commands/ai_provider/mod.rs`). The accepted
  values are generated from the schema into `ipc_contracts/ai_intents.rs`,
  so they cannot drift from a list nobody wrote down here.
- **`temperature`** (and the other numeric sampling fields) — an explicit
  **override** that beats `intent` on every adapter. In practice it is only
  ever set by the per-model "Custom temperature" control in Settings; it is
  not a default the app applies.

#### `ai.activeConfig`

```ts
activeConfig(): Promise<ActiveAiConfig>;
```

The backend-owned active AI _generation_ provider config — the single source
of truth for which provider/model/baseUrl generation routes to (task #16).
The renderer reads this (never the request) so it can no longer point
generation at an arbitrary endpoint. `providers` is always present (maybe
empty); `activeProvider`/`model`/`baseUrl` are absent when unseeded.

#### `ai.setActiveProvider`

```ts
setActiveProvider(req: { provider: string }): Promise<ActiveAiConfig | { error: string }>;
```

Switch the active provider (the "switch" half of the switch-vs-edit split).
Returns the fresh active config, or `{ error }` on an invalid id.

#### `ai.setProviderSettings`

```ts
setProviderSettings(req: {
    provider: string;
    model?: string | null;
    baseUrl?: string | null;
    /** 512–131072, validated server-side. Only Ollama acts on it (`num_ctx`). */
    contextWindow?: number | null;
  }): Promise<ActiveAiConfig | { error: string }>;
```

Edit a (possibly non-active) provider's model/base_url/context window
without flipping the active provider (the "edit" half). Returns the fresh
active config, or `{ error }` when server-side validation rejects any of
them — including against fields it did NOT send (the merged row is what is
validated, so patching in a cross-family model still fails).

**PATCH semantics, per field:**

- **omitted** → keep whatever is stored. Send only what changed.
- **`null`** → clear the stored value.
- **a value** → set it.

Replace-everything was the first design and it erased fields at three call
sites before the day was out; absence is what a caller produces by
accident, so absence is the harmless case.

`contextWindow` is the window for the MODEL in this entry, so send it
alongside a model change and let it be `null` when the new model has none.

#### `ai.seedActiveConfig`

```ts
seedActiveConfig(req: {
    config: AiConfigSnapshot;
  }): Promise<{ seeded: boolean } | { error: string }>;
```

One-time first-run seed from the renderer's migrated Zustand config.
Row-presence gated server-side, so re-calls are safe no-ops.

#### `ai.stageOverrides`

```ts
stageOverrides(): Promise<Record<string, AiStageOverride>>;
```

Every explicitly-set per-stage model override, keyed by pipeline stage
name (the `PIPELINE_STAGES` vocabulary from `@ajh/shared`).

**Absent means the active provider.** A stage with no entry is not
"overridden to the default" — it was never configured, and the backend
resolves it through the normal active-config path. Render the difference:
a suggested value must be shown as a suggestion until the user applies it,
because nothing here is applied on the user's behalf.

#### `ai.setStageOverride`

```ts
setStageOverride(req: {
    stage: string;
    provider: string;
    model?: string;
    contextWindow?: number;
  }): Promise<Record<string, AiStageOverride> | { error: string }>;
```

Point ONE stage at a provider + model. Returns the fresh override map, or
`{ error }` when server-side validation rejects the stage name, the
provider, the model (cross-family check) or the context window
(512–131072).

`model` may be empty ONLY for a CLI-agent provider, which runs on its own
configured default.

No base URL: the stage uses the one stored for `provider` — see
`AiStageOverride`. Change it in that provider's settings and every
override on it follows.

#### `ai.clearStageOverride`

```ts
clearStageOverride(req: {
    stage: string;
  }): Promise<Record<string, AiStageOverride> | { error: string }>;
```

Return ONE stage to the active provider. A no-op for a stage that has no
override. Returns the fresh override map.

#### `ai.searchSettings`

```ts
searchSettings(): Promise<AiSearchSettings>;
```

The web-search backend settings for company research: the URL of a SearXNG-compatible
search server (SearXNG, RustXNG) the user runs themselves. `searxngUrl` is `null` when
unset. Not a secret, so it is stored beside the provider config, not in the keychain (the
Exa key keeps using the provider-key commands).

Research order when several are configured: the provider's own search, then this server,
then Exa. Each later backend is tried only when the earlier one fails with billing or auth.

#### `ai.setSearchSettings`

```ts
setSearchSettings(req: {
    searxngUrl: string | null;
  }): Promise<AiSearchSettings | { error: string }>;
```

Set the SearXNG-compatible server URL, or clear it with `null`/blank. Validated
server-side: http or https with a host, no query or fragment. Returns the fresh settings,
or `{ error }` when the URL is rejected.

#### `ai.generatePipeline`

```ts
generatePipeline(req: AiGenerateRequest): Promise<{ jobId: string }>;
```

Stream a generation through the backend orchestration pipeline. Same wire
shape as `generate`, but the work runs as a composable `Pipeline` (so feature
generators share one lifecycle). Used by resume/cover-letter generation.

#### `ai.onStream`

```ts
onStream(handler: (chunk: AiStreamChunk) => void): () => void;
```

#### `ai.listModels`

```ts
listModels(): Promise<Array<{ name: string }>>;
```

#### `ai.inspectModel`

```ts
inspectModel(req: { model: string }): Promise<ModelInspectResult | null>;
```

Inspect a local (Ollama) model's real context window + size via `/api/show`,
to suggest safe generation limits. Returns `null` for non-local providers or
an unreachable Ollama server.

#### `ai.researchCompany`

```ts
researchCompany(req: {
    jobAd: string;
    /** Accurate AI-extracted company name; preferred over heuristic job-ad extraction. */
    company?: string;
    /** Accurate AI-extracted job title; preferred over heuristic job-ad
     *  extraction, whose last resort is the ad's first short line — on a scraped
     *  page routinely an apply button ("Jetzt bewerben") or a nav link. */
    role?: string;
    /** The SAME reasoning-effort value a generation request carries. Sizes the
     *  backend's deadline around search + synthesis — synthesis is a model call,
     *  so its cost scales with the model's reasoning budget. Omit for the
     *  unscaled baseline. */
    effort?: string;
  }): Promise<{ company: string; brief: string }>;
```

Research the company named in a job ad and return a short factual brief —
used by the cover-letter "fit" paragraph and company-specific application
answers. Reuses the shared enricher: the active provider's own web search
(native tool, or the Ollama Web Search API for Ollama), cached. Degrades
gracefully — an empty brief, never an error, when the provider can't search
or the search fails. The brief is reference context only; every prompt that
consumes it fences it as untrusted input (ADR-010).

#### `ai.lookupSalary`

```ts
lookupSalary(req: {
    role: string;
    company?: string;
    location?: string;
    /** ISO-3166 alpha-2 job country, when known — grounds `currency` below. */
    country?: string;
    /** Authoritative ISO-4217 currency for `country` (resolve client-side via
     *  `countryToCurrency`). Pins the researched/reported currency server-side
     *  so a blank/weak `location` can't let the model default to USD or
     *  hallucinate one; omitted when the country is unknown, which preserves
     *  today's unconstrained "local currency for that location" behavior. */
    currency?: string;
    /** See `researchCompany.effort` — the same deadline scaling applies here. */
    effort?: string;
  }): Promise<SalaryRange | null>;
```

Web-grounded market salary-range lookup for the salary application
question. Reuses the active provider's own web search (same channel as
`researchCompany`), parsed and strictly validated server-side, cached.
Degrades gracefully — `null`, never an error, when the provider can't
search, the search yields nothing reliable, or times out. Only validated
integers + a sanitized currency code are ever returned; no raw web text
crosses this boundary.

#### `ai.researchAnswer`

```ts
researchAnswer(req: { question: string; role?: string; company?: string }): Promise<string>;
```

Best-effort, per-question web-search reference notes for an application
answer — opt-in sibling of `researchCompany`, scoped to a single
question's topic (combines it with the role + company for relevance)
rather than a general company brief. Reuses the same backend enricher
channel: the active provider's own web search (native tool, or the Ollama
Web Search API), gated on the provider's actual search support. Degrades
gracefully — an empty string, never an error, when the provider can't
search or the search fails, so answer generation always proceeds exactly
as without web search. The notes are reference context only; the prompt
layer fences them as untrusted and never lets them write the answer.

#### `ai.pullModel`

```ts
pullModel(model: string): Promise<{ jobId: string }>;
```

Download a local Ollama model by name — multi-GB, consuming disk and bandwidth.

#### `ai.unloadModel`

```ts
unloadModel(model: string): Promise<void>;
```

#### `ai.embed`

```ts
embed(req: {
    text: string;
    model?: string;
  }): Promise<
    { vector: number[]; dim: number; provider: string; model: string } | { error: string }
  >;
```

Synchronous embedding — returns the vector, or `{ error }` on any
provider/config failure (a context-length overflow, a missing key, an
unreachable host, …).

`model` is part of the wire shape but the handler does not read it: the
active embedding config persisted in the document store always wins
(`ai_embed` → `documents::embed`).

Input longer than the provider's per-chunk limit is split, embedded per
chunk, mean-pooled and L2-normalized into one vector. A context-length
overflow is retried adaptively INSIDE this same call (the chunk is halved
down to a floor, and the working cap is learned once per document) — never
a follow-up request the caller has to issue.

#### `ai.setProviderKey`

```ts
setProviderKey(req: { provider: string; apiKey: string }): Promise<{ success: boolean }>;
```

Store an API key for a cloud AI provider in the OS keychain.

#### `ai.removeProviderKey`

```ts
removeProviderKey(req: { provider: string }): Promise<{ success: boolean }>;
```

Remove a stored provider API key from the OS keychain.

#### `ai.hasProviderKey`

```ts
hasProviderKey(req: { provider: string }): Promise<{ has: boolean }>;
```

Check whether a provider API key is stored (does not return the key).

#### `ai.testProviderKey`

```ts
testProviderKey(req: {
    provider: string;
    baseUrl?: string;
  }): Promise<{ success: boolean; error?: string }>;
```

Test whether a stored provider API key is valid by making a lightweight API call.
`baseUrl` is forwarded for OpenAI-compatible servers (LM Studio, vLLM, etc.).

#### `ai.listProviderModels`

```ts
listProviderModels(req: { provider: string; baseUrl?: string }): Promise<ProviderModelInfo[]>;
```

Fetch available models from a cloud provider using its stored API key.
`baseUrl` is forwarded for OpenAI-compatible servers.

Rejects — never resolves with a partial list — when the stored key is
missing or refused, the provider is unreachable, or the catalogue response
cannot be parsed. There is no cached-list fallback, so verifying a
freshly-entered key in onboarding cannot pass on stale data.

#### `ai.modelCapabilities`

```ts
modelCapabilities(req: {
    provider: string;
    model?: string;
    baseUrl?: string;
  }): Promise<{ supportsWebSearch: boolean; supportsReasoning: boolean; effortLevels: string[] }>;
```

Capability probe for a provider/model. Network-free, but NOT static: it
reads stored credentials to answer `supportsWebSearch` — whether it can
attempt a web-grounded company/role search, whether it accepts a
reasoning-effort value, and (when it does) exactly which levels this MODEL
accepts. Reads the Rust `ModelCapabilities` matrix + `AiProvider::effort_levels`
(the same values the backend gates `research*` and each adapter's own
effort field on), so the renderer never mirrors the per-provider/per-model
vocabulary and a new provider or model needs zero TS change — some
providers' accepted level SET genuinely varies by model tier (Gemini), not
just by provider, which is why this is a per-model lookup rather than a
static per-provider list. Drives the capability-driven default of the
tailoring "search company" toggle, and the Settings → AI effort picker
(which renders exactly the `effortLevels` this returns). Unknown/
unresolvable providers degrade to `supportsWebSearch: false`,
`supportsReasoning: false`, `effortLevels: []`. `baseUrl` is forwarded for
OpenAI-compatible servers.

`supportsWebSearch` is a CONFIGURATION answer, not a capability one: true
when a search backend can actually serve research — the provider's own, or
the configured fallback. A provider that advertises search but has no key
for it reads false, because the brief it would produce is empty.

#### `ai.embeddingStatus`

```ts
embeddingStatus(): Promise<EmbeddingStatus>;
```

Active embedding space, per-space vector counts, and document index coverage.

#### `ai.setEmbeddingConfig`

```ts
setEmbeddingConfig(req: {
    provider: string;
    model?: string;
    baseUrl?: string;
  }): Promise<{ success: boolean; error?: string; config?: EmbeddingConfig }>;
```

Set the active embedding provider/model. An empty model resolves to the
provider's default. Changing it changes the embedding space — call
`reembedAll` afterwards to rebuild the index.

#### `ai.reembedAll`

```ts
reembedAll(): Promise<{ jobId: string }>;
```

Re-embed every document with the active embedding config. Returns a job id.

#### `ai.indexStaleDocuments`

```ts
indexStaleDocuments(): Promise<{ jobId: string | null }>;
```

Index ONLY the documents with no usable vector in the active embedding
space — a newly imported résumé, or everything after the provider/model
changed. Backs the `autoIndexOnUpload` preference.

Not `reembedAll`: that re-embeds every document unconditionally, which would
re-bill a cloud embedding provider for already-indexed documents each time
one new file is added.

`jobId` is `null` when nothing was stale, so the caller can stay silent
rather than show progress for a no-op.

#### `ai.spendSummary`

```ts
spendSummary(days?: number): Promise<AiSpendSummary>;
```

Read-only AI-spend summary: `today`'s REAL per-provider token totals — as
reported by each provider's own response, never estimated — plus an
ESTIMATED USD cost from a static list-price rate table. The dollar
figure is a best-effort ballpark (BYO-key users have no billing API to
query), not a billing-accurate source. Local (Ollama) and CLI-agent
calls always cost $0.

`days` scopes `AiSpendSummary.windowTotals`/`perProvider` to the
last N UTC days ending today; omitted (or `1`) means "since midnight
today". The resolved window is echoed back as
`AiSpendSummary.window`. `perProvider` lists every provider that
ever recorded a call, not just ones active in this window — see
`AiSpendProviderTotals.reason`.

`AiSpendSummary.today` is ALWAYS calendar-day, regardless of
`days` — read `AiSpendSummary.windowTotals` for the requested
window's total, never `today`, whenever `days > 1` was requested.

### Channels — `ai`

`AI_CHANNELS` in `packages/shared/src/ipc/contracts/ai.ts`:

| Key           | Channel          |
| ------------- | ---------------- |
| `generate`    | `ai:generate`    |
| `listModels`  | `ai:listModels`  |
| `pullModel`   | `ai:pullModel`   |
| `unloadModel` | `ai:unloadModel` |
| `embed`       | `ai:embed`       |

`AI_CHANNELS` registers 5 of this namespace's 31 methods; the rest have no entry in it.

### Types — `ai`

Declared in `packages/shared/src/ipc/contracts/ai.ts`.

```ts
/**
 * One entry in a provider's model catalogue (`listProviderModels`). `name` is
 * the canonical id everything selects on (a stored model preference matches
 * against it) and is always present — every other field is optional because
 * no single provider's models endpoint returns all of them: see
 * `AiProvider::list_models`/`model_entry` in the Rust backend
 * (`apps/desktop/src-tauri/src/commands/ai_provider/mod.rs` / `catalogue.rs`) for
 * exactly which fields each provider supplies. A provider that doesn't return a
 * field omits it here entirely — never a fabricated zero/empty-string/
 * "unknown" sentinel; treat absent as absent.
 */
export interface ProviderModelInfo {
  name: string;
  /** Human-readable label, when the provider returns one distinct from `name`. */
  displayName?: string;
  /**
   * Unix epoch MILLISECONDS. Normalized on the Rust side across providers'
   * native wire formats (an RFC3339 string, a unix-epoch-SECONDS integer) —
   * never a provider's raw representation — so this never needs per-provider
   * branching to sort.
   */
  createdAt?: number;
  /** Max input tokens, when the provider's catalogue endpoint reports one. */
  contextLength?: number;
  /**
   * `'fallback'` when this entry came from a hardcoded curated list rather than
   * the provider's own live catalogue — currently only CLI agents whose
   * installed binary offers no model-enumeration command, or whose enumeration
   * attempt failed/timed out (see `CliAgentClient::list_models`/`resolve_models`
   * in the Rust backend). Absent means the entry is live/authoritative.
   */
  source?: 'fallback';
}

export interface EmbeddingConfig {
  provider: string;
  model: string;
  baseUrl?: string | null;
}

/** One provider's backend-persisted generation routing (`base_url` is only
 *  meaningful for `openai-compatible`). Mirrors the Rust `ProviderConfig`. */
export interface AiProviderRouting {
  model?: string;
  baseUrl?: string;
  /**
   * The context window (`num_ctx`) `model` is configured to run with, when the
   * user set one. Belongs to the model in this entry, not to the provider.
   *
   * This is what a STAGED run reads: the backend builds its own requests, so
   * the renderer's per-model limits map cannot reach it. Absent means the
   * provider's own default — never a guessed size.
   */
  contextWindow?: number;
}

/**
 * One pipeline stage's explicitly-chosen routing. Mirrors the Rust
 * `StageOverride`.
 *
 * Provider AND model, not a bare model id: moving the judge to a cloud model
 * while drafting locally is a change of provider, and a model-only shape would
 * have to guess which provider it belonged to. `contextWindow` belongs to the
 * model this entry names.
 *
 * There is deliberately NO `baseUrl`. The endpoint belongs to the PROVIDER, and
 * the backend reads it from that provider's own settings row when the stage
 * resolves — so an override always uses the URL Settings displays, and one
 * cannot be pointed at an endpoint no screen shows.
 */
export interface AiStageOverride {
  provider: string;
  /** Empty only for a CLI-agent provider. */
  model: string;
  contextWindow?: number;
}

/** The web-search backend settings. Mirrors the Rust `ai_search_settings` reply. */
export interface AiSearchSettings {
  /** Base URL of a SearXNG-compatible search server (SearXNG, RustXNG), `null` when unset. */
  searxngUrl: string | null;
}

/** The persisted snapshot the renderer seeds the backend store from — 1:1 with
 *  the old Zustand `aiProviderConfig` (`{ activeProvider, providers }`). */
export interface AiConfigSnapshot {
  activeProvider?: string;
  providers: Record<string, AiProviderRouting>;
  /** Per-stage overrides. Optional so a pre-override bundle still validates. */
  stageOverrides?: Record<string, AiStageOverride>;
  /** The SearXNG-compatible search server URL, when set. */
  searxngUrl?: string;
}

/** Backend-owned active generation config (task #16). The active provider's own
 *  resolved `model`/`baseUrl` plus the full `providers` map (for the Settings AI
 *  tab). `activeProvider`/`model`/`baseUrl` are absent when the store is unseeded;
 *  `providers` is always present (maybe empty). Mirrors the Rust `ActiveAiConfig`. */
export interface ActiveAiConfig {
  activeProvider?: string;
  model?: string;
  baseUrl?: string;
  /** The active provider entry's own {@link AiProviderRouting.contextWindow}. */
  contextWindow?: number;
  providers: Record<string, AiProviderRouting>;
}

/** A validated web-researched market salary range (mirrors the Rust
 *  `salary_research::SalaryRange` — min/max/currency only, already validated
 *  server-side before it crosses the IPC boundary). */
export interface SalaryRange {
  min: number;
  max: number;
  currency: string;
}

export interface EmbeddingSpaceInfo {
  provider: string;
  model: string;
  dim: number;
  count: number;
  active: boolean;
}

export interface EmbeddingStatus {
  active: EmbeddingConfig;
  spaces: EmbeddingSpaceInfo[];
  documents: { total: number; indexedInActiveSpace: number; stale: number };
  /**
   * An embedding job (auto-index or manual re-index) is running right now.
   *
   * The backend's own answer, so the UI never has to infer it — deducing
   * "indexing now" from the auto-index preference claims work is happening even
   * when the run already failed or was never started. Only one embedding job
   * runs at a time; a second trigger joins the running one.
   */
  indexing: boolean;
}

/** One provider's real token totals + estimated cost, over the requested
 *  {@link AiSpendSummary.window}. */
export interface AiSpendProviderTotals {
  provider: string;
  inputTokens: number;
  outputTokens: number;
  estCostUsd: number;
  /**
   * Present only on a "zero row": a provider that has recorded a call at
   * SOME point (so it belongs in the list) but had no activity in this
   * window. One of `'local — always $0'` (Ollama/CLI-agent — always free,
   * window or not), `'not priced'` (real tokens recorded at some point, but
   * never actually billed — e.g. an `openai-compatible` gateway that has
   * always pointed at a local server), or `'no spend in window'` (a
   * genuinely paid provider, just quiet right now).
   */
  reason?: 'local — always $0' | 'not priced' | 'no spend in window';
}

/**
 * One model's OBSERVED reasoning overhead, over ALL history (not just today —
 * "how much does this model think" does not reset at midnight).
 *
 * Only calls whose provider reported a DISTINCT reasoning-token count take
 * part, so `outputTokens` is the denominator over exactly those calls and
 * `thinkingTokens / outputTokens` is a like-for-like ratio. `calls` is the
 * sample size: treat a ratio from one or two calls as noise.
 *
 * A model that never appears is not a model that does no reasoning — it is one
 * whose provider does not report the split. Anthropic counts thinking inside
 * its output tokens and Ollama's `eval_count` includes the thinking channel, so
 * neither ever appears here. OpenAI and Gemini do report it — note that a
 * current OpenAI model that did no reasoning reports a measured `0` rather than
 * omitting the field, so it CAN appear here with a zero ratio, which is a real
 * observation ("this model does not think") and not the same as absence.
 * Render absence as "not measured", never as zero.
 */
export interface AiSpendModelThinking {
  provider: string;
  model: string;
  calls: number;
  thinkingTokens: number;
  outputTokens: number;
}

/** The requested/resolved AI-spend window (issue #1161) — what `windowTotals`
 *  and `perProvider` cover. `today` is ALWAYS calendar-day, never this window.
 *  `from`/`to` are epoch-ms boundaries. */
export interface AiSpendWindow {
  days: number;
  from: number;
  to: number;
}

/** Real AI-spend totals over {@link AiSpendSummary.window}, overall and per
 *  provider, plus the all-history per-model reasoning overhead where it was
 *  actually measured. */
export interface AiSpendSummary {
  window: AiSpendWindow;
  /** ALWAYS calendar-day (since midnight UTC today), regardless of the
   *  requested `days` — e.g. the agent-cli policy's proof source. For a
   *  `days > 1` window's total, read {@link windowTotals} instead. */
  today: { inputTokens: number; outputTokens: number; estCostUsd: number };
  /**
   * Real totals over the requested {@link window} — "since midnight today"
   * when `days` is `1` (the same span {@link today} covers), or the full
   * N-day span otherwise. Read this instead of `today` for any `days > 1`
   * call, so a multi-day total is never misread as today's spend.
   */
  windowTotals: { inputTokens: number; outputTokens: number; estCostUsd: number };
  perProvider: AiSpendProviderTotals[];
  /** Empty until a provider that reports the split has been used — see
   *  {@link AiSpendModelThinking}. */
  thinkingByModel: AiSpendModelThinking[];
  /** `thinkingByModel` is ALWAYS all-history, regardless of {@link window} —
   *  "how does this model behave" does not reset at a window boundary. */
  thinkingByModelWindow: 'allTime';
}
```

### Referenced types — `ai`

- `packages/shared/src/schemas/index.ts` — `AiGenerateRequest`, `ModelInspectResult`
- `packages/shared/src/types/index.ts` — `AiStreamChunk`

---

## `aiGenerations`

Contract: `AiGenerationsContract` in `packages/shared/src/ipc/contracts/aiGenerations.ts`

### Methods — `aiGenerations`

- [`aiGenerations.list`](#aigenerationslist)
- [`aiGenerations.save`](#aigenerationssave)
- [`aiGenerations.update`](#aigenerationsupdate)
- [`aiGenerations.remove`](#aigenerationsremove)
- [`aiGenerations.removeBulk`](#aigenerationsremovebulk)

#### `aiGenerations.list`

```ts
list(): Promise<AiGenerationRecord[]>;
```

#### `aiGenerations.save`

```ts
save(req: AiGenerationSaveRequest): Promise<AiGenerationSaveResult>;
```

Per-job merge-upsert keyed on `jobUrl` (`merge_application` in
`apps/desktop/src-tauri/src/ai_generations/record.rs`): a résumé, a cover
letter, application answers and a company brief produced by separate
generation actions all land on ONE row when they share a `jobUrl`. A save
with no `jobUrl` (a manual generation) inserts its own row instead.

#### `aiGenerations.update`

```ts
update(req: AiGenerationUpdateRequest): Promise<void>;
```

#### `aiGenerations.remove`

```ts
remove(id: string): Promise<void>;
```

Permanently delete one saved generation row by id — no confirmation short of this call.

#### `aiGenerations.removeBulk`

```ts
removeBulk(ids: string[]): Promise<void>;
```

Permanently delete every generation row whose id is in `ids` — same no-confirmation delete as `remove`, batched.

### Channels — `aiGenerations`

`AI_GENERATIONS_CHANNELS` in `packages/shared/src/ipc/contracts/aiGenerations.ts`:

| Key          | Channel                    |
| ------------ | -------------------------- |
| `list`       | `aiGenerations:list`       |
| `save`       | `aiGenerations:save`       |
| `update`     | `aiGenerations:update`     |
| `remove`     | `aiGenerations:remove`     |
| `removeBulk` | `aiGenerations:removeBulk` |

### Types — `aiGenerations`

Declared in `packages/shared/src/ipc/contracts/aiGenerations.ts`.

```ts
export interface AiGenerationRecord {
  id: string;
  createdAt: number;
  candidateName: string;
  jobTitle: string;
  companyName: string;
  resumeLanguage: string;
  jobAdLanguage: string;
  targetLanguage: string;
  mismatch: boolean;
  topRequirements: string[];
  mode: string;
  resumeText: string;
  coverLetterText: string;
  jobAd: string;
  /** The job this generation targets — links the record to an autopilot found job. */
  jobUrl: string;
  /** The board the job came from (e.g. "linkedin"). */
  board: string;
  /** Answered application questions (the questions assistant), if any. */
  applicationAnswers: ApplicationAnswer[];
  /** The company-research brief used for this application, if any. */
  companyBrief: string;
  /** AI-suggested questions the candidate can ASK the interviewer, if any. */
  interviewQuestions: InterviewQuestion[];
  /**
   * The persisted apply-by-email draft (subject line + body). Optional because
   * records serialised before these columns existed — e.g. an older exported
   * backup replayed through a test fixture — carry neither field.
   */
  emailSubject?: string;
  emailBody?: string;
  /**
   * Parent Application FK — set at save time (and backfilled at boot for legacy
   * rows). The Application detail page joins this generation's docs by this id, not
   * by url, because the Application stores the NORMALIZED url and the generation the
   * RAW one (they never match for query-id boards like Indeed). Absent when unlinked.
   */
  applicationId?: string;
  /**
   * The library résumé (document id) the run behind this generation tailored from;
   * a regenerate starts from it again. Absent for a pasted-text run or an older row.
   */
  baseResumeId?: string;
  /**
   * Serialized JSON wrapper `{schemaVersion, pipeline, generatedAt, resume?,
   * coverLetter?}` (this shape is renderer-owned) holding the deterministic
   * content-quality report(s). Each per-document key holds a SLOT —
   * `{report, sourceTextHash}`: `validate::content::ContentReport` plus the
   * hash of the exact text it validated, so the renderer can flag that
   * document stale against the current résumé/letter text. The hash lives
   * inside the slot precisely because the merge below is per TOP-LEVEL key: a
   * sibling hash map would be replaced wholesale by a single-document save,
   * orphaning the other document's anchor. The Rust store never clears a
   * report on a text edit, so staleness display is entirely a renderer-side,
   * read-time decision.
   *
   * Always present on a record returned from `list`/`save` (possibly `''` = no
   * report yet, or the row predates this field) — unlike on
   * {@link AiGenerationSaveRequest.qualityReport}, where it is genuinely
   * optional (omit to leave whatever report is already on the aggregate). A
   * save MERGES its incoming wrapper onto the existing one per TOP-LEVEL key:
   * a letter-only save overlays only `coverLetter` (plus the envelope fields)
   * and leaves a stored `resume` sub-report untouched, and vice versa. See
   * ADR-007 addendum — a manual text edit via {@link AiGenerationUpdateRequest}
   * deliberately never clears this.
   */
  qualityReport?: string;
}

export interface AiGenerationSaveRequest {
  candidateName: string;
  jobTitle: string;
  companyName: string;
  resumeLanguage: string;
  jobAdLanguage: string;
  targetLanguage: string;
  mismatch: boolean;
  topRequirements: string[];
  mode: string;
  resumeText: string;
  coverLetterText: string;
  jobAd: string;
  /** The job this generation targets (links the generation to its Application; generating does not mark it applied). */
  jobUrl?: string;
  /** The board the job came from. */
  board?: string;
  /** Answered application questions to persist on the (per-job) record. */
  applicationAnswers?: ApplicationAnswer[];
  /** The company-research brief used, persisted for audit. */
  companyBrief?: string;
  /** AI-suggested interview questions to persist on the (per-job) record. */
  interviewQuestions?: InterviewQuestion[];
  /**
   * The apply-by-email draft to persist on the (per-job) record. Merged like
   * `coverLetterText`: a non-blank value overwrites the stored draft, a blank
   * one leaves it untouched — so a résumé/answers save can't wipe the email.
   */
  emailSubject?: string;
  emailBody?: string;
  /**
   * Deterministic content-quality report wrapper to merge onto the aggregate
   * (see {@link AiGenerationRecord.qualityReport} for the shape and the
   * per-key merge rule). Renderer's job to compute it (typically right after a
   * resume/cover regeneration) and pass it here; an absent/empty value merges
   * nothing, leaving whatever report is already on the aggregate untouched.
   */
  qualityReport?: string;
  /**
   * The library résumé (document id) this save was tailored from. Omit for a
   * pasted-text run; the backend only records an id that names a stored document.
   */
  baseResumeId?: string;
}

/**
 * Edit the résumé/cover-letter text of an existing saved generation, selected by
 * `id`. Unlike {@link AiGenerationSaveRequest} (a per-job merge-upsert that keeps
 * existing non-empty text), this is a direct overwrite — so a user editing a
 * saved generation can blank out or fully replace the text. Each text field is
 * optional; an absent field is left unchanged.
 */
export interface AiGenerationUpdateRequest {
  id: string;
  resumeText?: string;
  coverLetterText?: string;
}

/**
 * Result of `save` — the Rust command reports failure IN-BAND (it resolves with
 * `{ error }` instead of rejecting), so a caller's `onError` never fires for a
 * store failure. Modelled as a union of the two disjoint arms the command
 * actually returns, which makes the compiler refuse a bare `result.id` until
 * the failure arm has been narrowed out (`'error' in result`) — the check is
 * otherwise trivially forgotten, which is exactly how it was missed here.
 */
export type AiGenerationSaveResult = { id: string; success: true } | { error: string };
```

### Referenced types — `aiGenerations`

- `packages/shared/src/types/index.ts` — `ApplicationAnswer`, `InterviewQuestion`

---

## `applications`

Application-tracking capability (ADR 0001). The Generate trigger lives in the
`aiGenerations.save` flow (it upserts the Application as a side-effect); the two
creation triggers here are the doc-less ones: `track` (manual, → `applied`) and
`saveFromPosting` (Jobs-page Save, → `saved`).

## One contact per application

`contactName`/`contactEmail` are **canonical** — the single primary contact
(recruiter / hiring manager / apply-by-email recipient). `recipientName`/
`recipientEmail` are **deprecated aliases** of them:

| Direction                                | Behaviour                                               |
| ---------------------------------------- | ------------------------------------------------------- |
| `update({ contactName })`                | writes the canonical field                              |
| `update({ recipientName })`              | writes the SAME canonical field                         |
| `update({ contactName, recipientName })` | canonical wins; the alias is ignored                    |
| response (`list`/`get`)                  | `recipientName === contactName` always (same for email) |

Both email names go through the same server-side address validation, and an
invalid one rejects the whole patch with `{ error }`. New UI should read and
write `contactName`/`contactEmail` only.

## Follow-up reminders

`nextActionAt` (epoch ms, nullable) is the reminder. A backend sweep raises a
notification (`kind: 'application.follow_up'`, route `/applications` with
`search.highlight = <id>`) once per due date for non-terminal applications;
moving or clearing `nextActionAt` re-arms it. `nextActionNotifiedAt` is the
read-only dedupe marker behind that "once" — it exists on the wire only so a
backup round trip does not re-announce delivered reminders, and `update()`
deliberately has no field for it. There is **no** counts command:
overdue/upcoming badges are derived client-side from the `nextActionAt` values
already carried by `list()` (see `features/applications/lib/pipeline.ts`).

## Email-derived status adjudication (v2)

`get()`'s `events` now also carry `StatusEvent.source`/
`StatusEvent.confirmed`. A `source: 'email'` row with `confirmed: false`
is a provisional, auto-written transition (see the `email.match` notification)
that the timeline must render distinctly, with Accept/Reject affordances:

- `acceptStatusEvent` sets `confirmed` to `true` in place — the status itself is
  untouched (the auto-write already applied it).
- `rejectStatusEvent` reverts the status BY COMPARE-AND-SET (a status the user
  changed by hand in the meantime is never clobbered — the row is simply
  marked reviewed instead) and APPENDS a reversal event
  (`source: 'email_reject'`); `status_events` stays append-only, so the
  original row is never edited or deleted.

**Both require `StatusEvent.eventId` — the id of the SPECIFIC row
being actioned, not just the application id.** Two provisional rows can
coexist (a confirmation email, then a later rejection email, both still
unreviewed); always pass the `eventId` of the exact row the Accept/Reject
affordance was rendered on. Both are idempotent no-ops (`{ success: true
}`, nothing changed) when `eventId` does not resolve to a pending
unconfirmed row for `id` — never an error a UI needs to branch on.
The invariant runs the other way, and it is the one that matters:
**`confirmed: false` marks exactly the rows a human has not ruled on
yet** — see `StatusEvent.confirmed`, which owns the rule and
enumerates what may write it. That is the entire safety model for a
classifier with a recorded precision limit (see `docs/knowledge/
decision-records/0013-email-confirmation-watching.md`).

Contract: `ApplicationsContract` in `packages/shared/src/ipc/contracts/applications.ts`

### Methods — `applications`

- [`applications.list`](#applicationslist)
- [`applications.get`](#applicationsget)
- [`applications.setStatus`](#applicationssetstatus)
- [`applications.acceptStatusEvent`](#applicationsacceptstatusevent)
- [`applications.rejectStatusEvent`](#applicationsrejectstatusevent)
- [`applications.update`](#applicationsupdate)
- [`applications.remove`](#applicationsremove)
- [`applications.track`](#applicationstrack)
- [`applications.saveFromPosting`](#applicationssavefromposting)
- [`applications.onChanged`](#applicationsonchanged)

#### `applications.list`

```ts
list(): Promise<Application[]>;
```

#### `applications.get`

```ts
get(id: string): Promise<ApplicationDetail>;
```

#### `applications.setStatus`

```ts
setStatus(args: {
    id: string;
    status: string;
    note?: string;
  }): Promise<ApplicationMutationResult>;
```

Transition the status, optionally recording a free-text `note` — persisted
on the appended `status_events` row and returned as `StatusEvent.note` by
`get()` (the interaction log).

#### `applications.acceptStatusEvent`

```ts
acceptStatusEvent(args: { id: string; eventId: number }): Promise<ApplicationMutationResult>;
```

Accept the SPECIFIC email-derived, unconfirmed status-event row
`eventId` names — sets its `StatusEvent.confirmed` flag to `true`; the
status itself is untouched. `eventId` must be the
`StatusEvent.eventId` of the exact row the Accept affordance was
rendered on — see `StatusEvent.eventId`'s doc for why "the most
recent pending row" is not a safe substitute. A no-op when `eventId`
does not resolve to a pending row for `id` (still `{ success: true }`,
not an error).

#### `applications.rejectStatusEvent`

```ts
rejectStatusEvent(args: { id: string; eventId: number }): Promise<ApplicationMutationResult>;
```

Reject the SPECIFIC email-derived, unconfirmed status-event row
`eventId` names — reverts the status by compare-and-set (never clobbers
a status that moved on, whether by the user's own hand or a later
email, in the meantime) and appends a reversal event. Same
`eventId`-targeting requirement as `acceptStatusEvent`. A no-op
when `eventId` does not resolve to a pending row.

#### `applications.update`

```ts
update(req: ApplicationUpdateRequest): Promise<ApplicationMutationResult>;
```

Patch the user-editable tracking fields of an Application.

#### `applications.remove`

```ts
remove(args: { id: string; keepDocuments: boolean }): Promise<ApplicationMutationResult>;
```

Delete the Application and its status history — always irreversible; `keepDocuments: false`
ALSO deletes every résumé/cover-letter generation produced for it, while `keepDocuments:
 true` instead detaches those generations, which survive as orphaned documents outside this
Application.

#### `applications.track`

```ts
track(req: ApplicationTrackRequest): Promise<ApplicationCreateResult>;
```

#### `applications.saveFromPosting`

```ts
saveFromPosting(req: ApplicationTrackRequest): Promise<ApplicationCreateResult>;
```

#### `applications.onChanged`

```ts
onChanged(handler: (event: ApplicationChangedEvent) => void): () => void;
```

Subscribe to out-of-band application changes (e.g. browser-extension imports).
Returns a sync unsubscribe handle.

### Channels — `applications`

`APPLICATIONS_CHANNELS` in `packages/shared/src/ipc/contracts/applications.ts`:

| Key                 | Channel                          |
| ------------------- | -------------------------------- |
| `list`              | `applications:list`              |
| `get`               | `applications:get`               |
| `setStatus`         | `applications:setStatus`         |
| `acceptStatusEvent` | `applications:acceptStatusEvent` |
| `rejectStatusEvent` | `applications:rejectStatusEvent` |
| `update`            | `applications:update`            |
| `remove`            | `applications:remove`            |
| `track`             | `applications:track`             |
| `saveFromPosting`   | `applications:saveFromPosting`   |

`APPLICATIONS_CHANNELS` registers 9 of this namespace's 10 methods; the rest have no entry in it.

### Types — `applications`

Declared in `packages/shared/src/ipc/contracts/applications.ts`.

```ts
/** The detail payload for one Application: the aggregate plus its status history. */
export interface ApplicationDetail {
  application: Application | null;
  events: StatusEvent[];
}

/** Result of a mutating command (matches the Rust `{ success } | { error }` shape). */
export interface ApplicationMutationResult {
  success?: boolean;
  error?: string;
}

/** Result of a create command. */
export interface ApplicationCreateResult {
  id?: string;
  success?: boolean;
  error?: string;
}

/**
 * Event payload emitted when an Application is created/changed out-of-band — e.g.
 * a job imported via the browser-extension bridge. Carries the affected id so
 * consumers can refresh the applications (and postings) lists live, plus a
 * best-effort title/company/status so a live toast can name the job without a
 * refetch race. The descriptive fields are OPTIONAL — an older emitter (or a
 * non-import change) may send only `applicationId`.
 */
export interface ApplicationChangedEvent {
  applicationId: string;
  /** Parsed job title, for a live notification ("Imported '<title>'"). */
  title?: string;
  /** Parsed company name, shown alongside the title. */
  company?: string;
  /** Resulting status id (e.g. `saved`, `applied`). */
  status?: string;
}
```

### Referenced types — `applications`

- `packages/shared/src/schemas/index.ts` — `ApplicationTrackRequest`, `ApplicationUpdateRequest`
- `packages/shared/src/types/index.ts` — `Application`, `StatusEvent`

---

## `autopilot`

Job-discovery agent: saved searches that run on a schedule, then rank and
surface the matching jobs. It never submits anything — auto-apply was
removed, so a stored cover letter is a reusable starting point for the apply
assistant, and the opt-in `assistant` notes are read-only enrichment. The
user tailors and applies by hand.

Contract: `AutopilotContract` in `packages/shared/src/ipc/contracts/autopilot.ts`

### Methods — `autopilot`

- [`autopilot.list`](#autopilotlist)
- [`autopilot.get`](#autopilotget)
- [`autopilot.create`](#autopilotcreate)
- [`autopilot.update`](#autopilotupdate)
- [`autopilot.remove`](#autopilotremove)
- [`autopilot.run`](#autopilotrun)
- [`autopilot.pause`](#autopilotpause)
- [`autopilot.resume`](#autopilotresume)
- [`autopilot.onStep`](#autopilotonstep)
- [`autopilot.onFocus`](#autopilotonfocus)
- [`autopilot.takePendingFocus`](#autopilottakependingfocus)
- [`autopilot.bestMatches`](#autopilotbestmatches)
- [`autopilot.dismissIdentityReview`](#autopilotdismissidentityreview)
- [`autopilot.checkAvailability`](#autopilotcheckavailability)

#### `autopilot.list`

```ts
list(): Promise<Autopilot[]>;
```

Every autopilot.

#### `autopilot.get`

```ts
get(req: { autopilotId: string }): Promise<Autopilot | null>;
```

#### `autopilot.create`

```ts
create(req: AutopilotCreate): Promise<Autopilot & { warning?: string }>;
```

Resolves with the saved record; `warning` is set when the library has no base résumé (agent/MCP callers read it; the wizard shows a localized notice).

#### `autopilot.update`

```ts
update(
    req: { autopilotId: string } & AutopilotUpdate
  ): Promise<(Autopilot & { warning?: string }) | null>;
```

Same reply as `create`, including the optional `warning`.

#### `autopilot.remove`

```ts
remove(req: { autopilotId: string }): Promise<void>;
```

Permanently delete this autopilot and stop its scheduled runs — the found-jobs history it built goes with it.

#### `autopilot.run`

```ts
run(req: { autopilotId: string }): Promise<{
    jobId?: string;
    error?: string;
    status?: AutopilotRunStatus;
    skipped?: 'already-running';
  }>;
```

Run an autopilot now. The backend command _resolves_ (does not reject) with
an `{ error }` payload on a scrape failure or unknown id, so callers MUST
inspect `error` — a resolved value is not proof of success. `jobId` is
present on every non-error outcome (success / cancel).

`status` mirrors the outcome persisted on the record (`completed` /
`completedWithErrors` / `failed`) on a run that reached the record site, so
a caller can tell a run that found real jobs from one where every board
failed WITHOUT re-fetching the record. Absent on the early `{ error }` and
`{ cancelled }` outcomes.

`skipped: 'already-running'` is the concurrent-run guard's early return: a
double-invoke of the SAME autopilot (a scheduler retry racing a fresh
occurrence, or two manual triggers) is de-duplicated rather than run twice.
No `jobId`/`error`/`status` accompanies it — no run happened for this call.

#### `autopilot.pause`

```ts
pause(req: { autopilotId: string }): Promise<void>;
```

#### `autopilot.resume`

```ts
resume(req: { autopilotId: string }): Promise<void>;
```

#### `autopilot.onStep`

```ts
onStep(handler: (event: AutopilotStepEvent) => void): () => void;
```

#### `autopilot.onFocus`

```ts
onFocus(handler: (event: AutopilotFocusEvent) => void): () => void;
```

Fired by the shell (tray "New jobs" click or a validated deep link) to
focus an autopilot's found-jobs panel. An empty `autopilotId` is a pure
"refresh the list" signal (e.g. after a tray Pause-All) with no navigation.

#### `autopilot.takePendingFocus`

```ts
takePendingFocus(): Promise<string | null>;
```

Atomically take + clear the autopilot-focus intent buffered by the shell.
A cold-start `ajh://autopilot/<id>` deep link fires the `autopilot:focus`
emit during Rust setup, before the renderer's `useAutopilotFocusNavigation`
listener attaches, so the event is lost; the shell buffers the id and the
renderer pulls it once its JS loop is live (on mount + on the emitted
event). The IPC response is reliable where the event was not. Resolves to
the buffered `autopilotId`, or `null` when nothing is buffered (the common
case — only set by a cold-start deep link). Mirrors `menu.takePending`.

#### `autopilot.bestMatches`

```ts
bestMatches(): Promise<AutopilotBestMatchesResult>;
```

The current top-scoring matches across every non-archived autopilot,
recomputed at query time (nothing about this list is persisted). The
population is every found job belonging to an `active` or `paused`
autopilot — an archived one contributes nothing, but pausing an autopilot
only stops it scraping, so its past finds still compete here. Jobs the
same posting was found by are merged into one row (`sources`), and a row
only appears when its best score clears its own score-kernel's "High"
tier cut (`MATCH_TIER_CUTS`) — an unscored job never qualifies. `matches`
is capped at a fixed size as a payload guard only; `total` is the
qualifying count before that cap, so `total > matches.length` signals
truncation the caller may want to communicate (e.g. "and N more").

#### `autopilot.dismissIdentityReview`

```ts
dismissIdentityReview(req: { autopilotId: string; url: string }): Promise<boolean>;
```

Release a found job held for identity review (issue #1445): its url
resolved to a different advert than the one stored, so the row kept its old
content and left Best Matches. Dismissing clears the hold and remembers that
exact drift so it does not re-flag on the next refresh (a different drift
does). `autopilotId` names the row the user acted on; every other copy of
`url`, in any autopilot, is released too, but only when it holds the SAME
drift (a different, unseen drift stays held). Dismissal never writes the
other advert onto the row: it only stops the flag and re-enables Apply.
Resolves `true` when a review was dismissed, `false` when none matched.

#### `autopilot.checkAvailability`

```ts
checkAvailability(req: { url: string }): Promise<AutopilotAvailabilityCheck>;
```

Verify on demand whether the posting at `url` still accepts applications (#1444) and
persist the verdict on every found job at that exact url (a repost under another url is a
different row and is untouched). One guarded fetch through the shared scrape budget; no
queue, no background crawl, nothing deleted. A login wall, captcha, 403/429, timeout or
network failure resolves `unknown`, never `closed`. Rows verified `closed`/`removed` leave
Best Matches.

### Channels — `autopilot`

`AUTOPILOT_CHANNELS` in `packages/shared/src/ipc/contracts/autopilot.ts`:

| Key                     | Channel                           |
| ----------------------- | --------------------------------- |
| `list`                  | `autopilot:list`                  |
| `get`                   | `autopilot:get`                   |
| `create`                | `autopilot:create`                |
| `update`                | `autopilot:update`                |
| `remove`                | `autopilot:remove`                |
| `run`                   | `autopilot:run`                   |
| `pause`                 | `autopilot:pause`                 |
| `resume`                | `autopilot:resume`                |
| `bestMatches`           | `autopilot:bestMatches`           |
| `dismissIdentityReview` | `autopilot:dismissIdentityReview` |
| `checkAvailability`     | `autopilot:checkAvailability`     |

`AUTOPILOT_CHANNELS` registers 11 of this namespace's 14 methods; the rest have no entry in it.

### Types — `autopilot`

Declared in `packages/shared/src/ipc/contracts/autopilot.ts`.

```ts
export interface AutopilotStepEvent {
  jobId: string;
  autopilotId: string;
  step: string;
  detail: string;
}

export interface AutopilotFocusEvent {
  autopilotId: string;
}

/** One autopilot that surfaced a {@link AutopilotBestMatch} row. */
export interface AutopilotBestMatchSource {
  autopilotId: string;
  autopilotName: string;
  /** The originating autopilot is currently paused (still contributes rows). */
  paused: boolean;
  /** When THIS autopilot first surfaced the job (its own found-jobs entry). */
  foundAt: number;
}

/**
 * One cross-autopilot best-match row. When the same posting was found by more
 * than one autopilot (or scraped from more than one board), those finds
 * collapse into a single row — `sources.length > 1` is how a caller tells a
 * merged duplicate from a single-source match. `clusterMembers` lists every
 * clustered copy INCLUDING the canonical member itself, not just the other
 * board copies — that completeness is what lets a dismissal match against
 * any member's own identity, not only the row's displayed one.
 */
export interface AutopilotBestMatch extends AutopilotNoteFit {
  /** Cluster id — usually stable across refetches, but the seed is chosen
   *  over the UNION of every non-archived autopilot's found jobs, so
   *  creating or archiving an autopilot can re-seed a block and change
   *  `key` for an otherwise-unchanged job. */
  key: string;
  title: string;
  company: string;
  /** The canonical member's url — the "view job" target. May not be the same
   *  posting `score` was computed from; see `scoreUrl`. */
  url: string;
  location?: string;
  board?: string;
  salaryMin?: number;
  salaryMax?: number;
  salaryCurrency?: string;
  /** The best-scored member's score. Always present — an unscored cluster
   *  never qualifies for this list. */
  score: number;
  scoreSource: 'keyword' | 'combined';
  scoreProvisional?: boolean;
  /** The base résumé the best-scored member was scored against (the role filter's key);
   *  absent for a job found before base résumés. */
  baseResumeId?: string;
  /** Title of `baseResumeId` as of that run — the role chip's text. */
  baseResumeTitle?: string;
  /** Present only when `score`/`scoreSource`/`scoreProvisional` belong to a
   *  DIFFERENT member than `url` (the best-scored member decides the score,
   *  the content-richest decides `url`, and they aren't always the same
   *  posting). Carries that member's own url so a caller can look up the
   *  actual posting the displayed score belongs to. */
  scoreUrl?: string;
  postedAt?: number;
  /** EARLIEST discovery across every source that surfaced this job. */
  foundAt: number;
  /** Any member of the cluster has an Application (`appliedExact || appliedRelated`). */
  applied?: boolean;
  /** This row's own url has an Application (#1447). */
  appliedExact?: boolean;
  /** Only ANOTHER member of the cluster has an Application, not this url (#1447). */
  appliedRelated?: boolean;
  /** Verified availability of the row's url (#1444). Closed/removed rows are not listed, so a
   *  present value is `open` or `unknown`; absent = never checked. */
  availability?: AutopilotAvailability;
  availabilityCheckedAt?: number;
  availabilitySource?: AutopilotAvailabilitySource;
  isAgency?: boolean;
  trust?: JobTrustAssessment;
  /** The canonical member's advisory ghost-job signals; absent when unknown. */
  ghostSignals?: AutopilotGhostSignals;
  /** The canonical member's AI-reasoned note, falling back to the
   *  best-scored member's, then any member's, when one exists. */
  assistantNotes?: string;
  /** Every clustered copy, including the canonical member itself — not just
   *  the other board copies. */
  clusterMembers?: Array<{ key: string; board?: string; url: string }>;
  /** Every autopilot that surfaced this job. Length > 1 means a merged duplicate. */
  sources: AutopilotBestMatchSource[];
}

/** Response shape for {@link AutopilotContract.bestMatches}. */
export interface AutopilotBestMatchesResult {
  /** Qualifying rows, pre-sorted: `combined`-scored rows first, then
   *  `keyword`-scored ones (the two kernels are not on one scale), each
   *  block ordered score desc, `key` asc. Capped at a fixed size — see
   *  {@link AutopilotContract.bestMatches}. */
  matches: AutopilotBestMatch[];
  /** Qualifying count BEFORE the cap. `total > matches.length` means truncated. */
  total: number;
  /** Distinct autopilots contributing at least one qualifying row. */
  autopilotCount: number;
}
```

### Referenced types — `autopilot`

- `packages/shared/src/schemas/index.ts` — `AutopilotCreate`, `AutopilotUpdate`
- `packages/shared/src/types/index.ts` — `Autopilot`, `AutopilotAvailability`, `AutopilotAvailabilityCheck`, `AutopilotAvailabilitySource`, `AutopilotGhostSignals`, `AutopilotNoteFit`, `AutopilotRunStatus`, `JobTrustAssessment`

---

## `boards`

Contract: `BoardsContract` in `packages/shared/src/ipc/contracts/boards.ts`

### Methods — `boards`

- [`boards.catalog`](#boardscatalog)
- [`boards.health`](#boardshealth)
- [`boards.connect`](#boardsconnect)
- [`boards.finishLogin`](#boardsfinishlogin)
- [`boards.disconnect`](#boardsdisconnect)
- [`boards.getStatus`](#boardsgetstatus)
- [`boards.importCookies`](#boardsimportcookies)

#### `boards.catalog`

```ts
catalog(): Promise<BoardCatalogEntry[]>;
```

Full scraper catalog (id, label, mode, auth tier, listed) from the
registry — `SCRAPERS` in
`apps/desktop/src-tauri/src/scraping/boards/mod.rs`, whose per-scraper
`Scraper` impl owns the auth tier and the listed flag.

The canonical id list is `BOARD_IDS` in
`packages/shared/src/schemas/index.ts`; it is not restated here, because
every copy of it has gone stale. `indeed`, `stepstone`, `xing`, `workday`
and `glassdoor` are no longer direct scrapers (ADR-026) — their postings
now arrive through the `aggregator` board.

#### `boards.health`

```ts
health(): Promise<BoardHealthEntry[]>;
```

Live per-board reliability across runs (Track B1). Boards with no recorded
history are simply absent.

#### `boards.connect`

```ts
connect(req: { boardId: string }): Promise<BoardConnectResult>;
```

Connect to a board by opening the user's own Chrome/Edge as a plain window
(no automation, so Google sign-in works) on a throwaway profile. Resolves
once the window is closed or `finishLogin` is called, after the session is
read back; `connected` says whether it holds a signed-in session.

#### `boards.finishLogin`

```ts
finishLogin(req: { boardId: string }): Promise<{ success: boolean }>;
```

"I'm done signing in": closes the board's open sign-in window and checks the
session. `success` is false when no window is open.

#### `boards.disconnect`

```ts
disconnect(req: { boardId: string }): Promise<void>;
```

Disconnect a board (closes context only; does not delete profile).

#### `boards.getStatus`

```ts
getStatus(req: { boardId: string }): Promise<BoardStatus>;
```

Get current connection status for a board, including whether a sign-in window is open.

#### `boards.importCookies`

```ts
importCookies(req: { boardId: string }): Promise<CookieImportResult>;
```

Try to import session cookies from the user's installed Chromium browsers
(Chrome, Edge, Brave), so the user can skip the in-app re-login.

Writes the SAME artifacts the in-app browser login produces, so nothing
downstream changes. Best-effort by design and never a regression: a missing
browser, a locked profile or a store this cannot decrypt all resolve as
non-error outcomes (see `CookieImportOutcome`), not as failures. Which
cookie encryption versions are covered, and why, is documented at the
implementation: `apps/desktop/src-tauri/src/scraping/board_login/import.rs`.

### Channels — `boards`

`BOARDS_CHANNELS` in `packages/shared/src/ipc/contracts/boards.ts`:

| Key             | Channel                |
| --------------- | ---------------------- |
| `catalog`       | `boards:catalog`       |
| `health`        | `boards:health`        |
| `connect`       | `boards:connect`       |
| `finishLogin`   | `boards:finishLogin`   |
| `disconnect`    | `boards:disconnect`    |
| `getStatus`     | `boards:getStatus`     |
| `importCookies` | `boards:importCookies` |

### Types — `boards`

Declared in `packages/shared/src/ipc/contracts/boards.ts`.

```ts
export type CookieImportOutcome =
  'Imported' | 'NoSession' | 'Undecryptable' | 'BrowserNotFound' | 'Error';

export interface CookieImportResult {
  outcome: CookieImportOutcome;
  imported: number;
}

/** Login requirement for a board, sourced from the Rust scraper registry. */
export type BoardAuthRequirement = 'guest' | 'optional' | 'required';

/** One board in the scraper catalog — the source of truth for the jobs picker. */
export interface BoardCatalogEntry {
  id: string;
  displayName: string;
  mode: string;
  auth: BoardAuthRequirement;
  /** Whether the board appears in the manual jobs picker. */
  listed: boolean;
  /**
   * Whether this board requires a company slug to return any results.
   * ATS platforms (Greenhouse, Lever, Ashby, Recruitee, Personio,
   * SmartRecruiters) set this to true. When true, the UI should show a company
   * input field and the engine will skip the board with `skipped: "needs-company"`
   * if no companies are supplied.
   */
  requiresCompany: boolean;
  /**
   * Whether the board narrows results by the requested location server-side.
   * When `false`, the engine conservatively post-filters this board's results
   * against the requested location (dropping only clear city mismatches; never
   * remote/unknown-location rows), so the picker can indicate which boards will
   * genuinely honor a location. Optional so older/absent payloads read as `false`.
   */
  supportsLocation?: boolean;
  /**
   * Whether the board narrows results by the requested work type server-side.
   * When `false`, the engine post-filters this board's results on device,
   * keeping every posting whose work type the board did not declare, so the
   * picker can indicate which boards will genuinely honor a work-type filter.
   * Optional so older/absent payloads read as `false`.
   */
  supportsWorkType?: boolean;
  /**
   * Curated companies this company-scoped ATS board will query when the user
   * supplies none; empty/absent for boards without a seed.
   */
  seededCompanies?: string[];
}

/** Why a sign-in window could not run; the renderer maps each code to its own copy. */
export type BoardLoginErrorCode =
  | 'unknownBoard'
  | 'alreadyOpen'
  | 'noBrowser'
  | 'flatpakUnsupported'
  | 'launch'
  | 'profileLocked'
  | 'readBack';

/** Result of a sign-in window. `errorCode` is set only when it could not run. */
export interface BoardConnectResult {
  connected: boolean;
  accountEmail?: string;
  errorCode?: BoardLoginErrorCode;
}

/** Connection state of a board; `signingIn` is true while its sign-in window is open. */
export interface BoardStatus {
  connected: boolean;
  signingIn?: boolean;
  accountEmail?: string;
  lastConnected?: number;
}

/**
 * Per-board outcome from a completed scrape job.
 * - `skipped: "needs-login"` — board bypassed because no session exists.
 * - `skipped: "needs-company"` — ATS board bypassed because no company slug was supplied.
 * - `skipped: "needs-keys"` — key-backed board bypassed because its API keys
 *   aren't configured; prompt the user to add them in Settings. No board emits
 *   this today: the aggregator was the only one, and its keyless freehire tier
 *   can answer without any key, so it never asks to be skipped.
 * - `truncated` — a paginated board kept a partial harvest after a mid-run page
 *   failure (e.g. `"page 3 of 5 failed: HTTP 429"`); `count` is a partial tally,
 *   not the full result set. Absent when the harvest ran to completion.
 * - `notes` — ZERO OR MORE INFORMATIONAL policies the board/engine applied that
 *   the user did not explicitly request (not a failure; `count` is still
 *   authoritative). Widened from a single optional `note` because up to three
 *   independent signals can legitimately coexist in one run: a board-native
 *   note, the central location filter, and the central work-type filter — a
 *   single slot silently dropped whichever one lost. Order fixes precedence
 *   when more than one applies: the board's own note first, then
 *   `location-filtered`, then `work-type-filtered`. Possible entries:
 *   - `"guessed-market:<cc>"` — no country was supplied, so the `<cc>` market was
 *     guessed and returned an authoritative result set; set a country for
 *     deterministic results.
 *   - `"broadened:<cc>"` — a sparse city search was widened country-wide within
 *     the `<cc>` market.
 *   - `"location-filtered:<n>"` — this board doesn't honor location server-side
 *     (`supportsLocation: false`), so the engine conservatively dropped `<n>`
 *     of its results whose own location clearly mismatched the request; never
 *     drops remote/unknown-location rows.
 *   - `"work-type-filtered:<n>"` — the sibling filter for the requested work
 *     type(s) (remote/hybrid/on-site): this board doesn't honor it server-side
 *     (`supportsWorkType: false`), so the engine conservatively dropped `<n>`
 *     of its results whose own DECLARED work type clearly mismatched; a row
 *     the board never declared a work type for is never dropped.
 *   - `"slugs-invalid:<n>"` — a company-slug ATS board rejected `<n>` of the
 *     supplied slugs pre-fetch (malformed company names) but still returned
 *     results from the valid ones. If EVERY slug was rejected it's an `error`,
 *     not a note.
 *   - `"rows-dropped:<n>"` — a company-slug ATS board dropped `<n>` individual
 *     response rows that failed per-row parsing (schema drift on those rows)
 *     while the rest parsed. If EVERY row of a company dropped it's counted as
 *     a fetch failure, not a note. At most one of `slugs-invalid`/`rows-dropped`
 *     is emitted per board per run (`slugs-invalid` wins when both apply).
 *   - `"companies-failed:<n>"` — a company-slug ATS board (Lever, Ashby) could
 *     not fetch `<n>` of the requested companies (404 on a rotted slug, 403,
 *     429, or a payload over the byte cap) while at least one other company
 *     succeeded, so the run still returned results. If EVERY fetch failed it's
 *     an `error`, not a note. Emitted independently of the
 *     `slugs-invalid`/`rows-dropped` pair above — those come from boards that
 *     validate slugs pre-fetch, this one from the boards that don't — but a
 *     board still reports at most ONE board-native note per run (it can still
 *     coexist with `location-filtered`/`work-type-filtered`, per the ordering
 *     above).
 *   `<cc>` is an ISO country code; an entry never carries the raw location text.
 */
/**
 * Verdict of a board's cross-run history (Track B1). Mirrors the Rust
 * `scraping::board_health::BoardHealthStatus`.
 *   - `unknown` — never actually contacted (only ever skipped).
 *   - `healthy` — the last run that contacted it succeeded, recently.
 *   - `failing` — it is in a failure streak.
 *   - `stale`   — not failing, but its last confirmed success is over a
 *     fortnight old (in practice: skipped ever since).
 *   - `flaky`   — working right now, but failing a meaningful share of its
 *     recent verified runs (`failedRuns` / `verifiedRuns`) — the alternating
 *     ok/fail pattern a consecutive-failure streak can't see.
 */
export type BoardHealthStatus = 'unknown' | 'healthy' | 'failing' | 'stale' | 'flaky';

/**
 * One board's reliability across runs, derived in Rust from every previous
 * run's `BoardScrapeSummary` and attached to the current one — what lets the UI
 * tell "this board found nothing today" apart from "this board has been broken
 * since Tuesday".
 *
 * Only an UNHEALTHY board carries this (see `BoardHealth::is_noteworthy`): a
 * healthy board's chip is unchanged. Timestamps are epoch-ms.
 */
export interface BoardHealth {
  status: BoardHealthStatus;
  /** Length of the current failure streak. Skipped runs neither extend nor
   *  break it — a skip is not a failure. */
  consecutiveFailures: number;
  /** Last run that returned results (or an empty-but-successful answer).
   *  Absent = the board has never succeeded. */
  lastSuccessAt?: number;
  /** Last run that contacted the board at all (success OR error). Absent =
   *  only ever skipped, so nothing has been verified. */
  lastVerifiedAt?: number;
  /** Start of the CURRENT failure streak — the "broken since" timestamp. */
  failingSince?: number;
  /** Why the streak is failing, capped in Rust. Still sanitized at display
   *  time like every other persisted reason. */
  lastError?: string;
  /** The scrape `jobId` of the run that produced this state — the per-board
   *  correlation id for the logs. Only ever set by a run that actually
   *  contacted the board, so a skipped run never claims authorship. */
  lastRunId?: string;
  /** Runs that actually contacted the board (ok + error) within a decayed
   *  rolling window (Rust bounds it, not the board's entire history); skips
   *  are excluded because they verify nothing. */
  verifiedRuns: number;
  /** Failures among those windowed runs. `failedRuns / verifiedRuns` is the
   *  flapping signal a consecutive-failure counter structurally cannot express. */
  failedRuns: number;
}

/** One board's live verdict, as returned by `boards_health`. */
export interface BoardHealthEntry {
  board: string;
  health: BoardHealth;
}

export interface BoardScrapeSummary {
  board: string;
  count: number;
  error?: string;
  skipped?: 'needs-login' | 'needs-company' | 'needs-keys';
  truncated?: string;
  notes?: string[];
  /** Cross-run reliability, present only when the board is unhealthy AND this
   *  is a LIVE scrape response. Never persisted (it is cross-run state, not part
   *  of this run) — a stored run record carries none, and the Autopilot card
   *  reads the current verdict from `boards_health` instead. */
  health?: BoardHealth;
}
```

---

## `cliAgents`

Contract: `CliAgentsContract` in `packages/shared/src/ipc/contracts/cliAgents.ts`

### Methods — `cliAgents`

- [`cliAgents.status`](#cliagentsstatus)
- [`cliAgents.redetect`](#cliagentsredetect)
- [`cliAgents.install`](#cliagentsinstall)

#### `cliAgents.status`

```ts
status(): Promise<CliAgentsStatus>;
```

Cached install status for every CLI agent (+ npm availability).

#### `cliAgents.redetect`

```ts
redetect(): Promise<CliAgentsStatus>;
```

Clear the detection cache and re-probe (call after an install).

#### `cliAgents.install`

```ts
install(opts: {
    commandName: string;
    args: string[];
    onOutput?: (line: string) => void;
    signal?: AbortSignal;
  }): Promise<CliAgentInstallResult>;
```

One-click install: spawn the capability-allowlisted command (fixed args) and
stream its output. Implemented over the shell plugin in the adapter — the
caller can't tell it isn't a plain IPC command. `commandName`/`args` come
verbatim from `CliAgentStatus`; the shell capability rejects anything
not in the static allowlist.

### Channels — `cliAgents`

`CLI_AGENTS_CHANNELS` in `packages/shared/src/ipc/contracts/cliAgents.ts`:

| Key        | Channel              |
| ---------- | -------------------- |
| `status`   | `cliAgents:status`   |
| `redetect` | `cliAgents:redetect` |

`CLI_AGENTS_CHANNELS` registers 2 of this namespace's 3 methods; the rest have no entry in it.

### Types — `cliAgents`

Declared in `packages/shared/src/ipc/contracts/cliAgents.ts`.

```ts
/** Per-agent install status for the Settings → AI "CLI agents" panel (#22). */
export interface CliAgentStatus {
  /** Provider id (`claude-code` | `codex` | `gemini-cli`). */
  id: string;
  /** Binary looked up on PATH (e.g. `claude`). */
  binary: string;
  installed: boolean;
  version: string | null;
  /** npm package that provides the binary (shown in the guide). */
  package: string;
  /** Official install/setup docs, opened by the guide path. */
  docsUrl: string;
  /** Shell-capability command name for the one-click install (`install-<id>`). */
  installCommandName: string;
  /** Exact args to pass `install` — must match the capability allowlist entry. */
  installArgs: string[];
}

export interface CliAgentsStatus {
  agents: CliAgentStatus[];
  /** `npm` on PATH — gates the one-click install (the guide always shows). */
  npmAvailable: boolean;
}

/** Result of a one-click install spawn. */
export interface CliAgentInstallResult {
  /** Process exit code (`null` if killed). `0` = success. */
  code: number | null;
  success: boolean;
}
```

---

## `companyContacts`

Company-contacts namespace: on-demand contact lookup for one company and the
local store of contacts the user chose to save (separate from referrals).

Contract: `CompanyContactsContract` in `packages/shared/src/ipc/contracts/companyContacts.ts`

### Methods — `companyContacts`

- [`companyContacts.lookup`](#companycontactslookup)
- [`companyContacts.save`](#companycontactssave)
- [`companyContacts.createCompany`](#companycontactscreatecompany)
- [`companyContacts.list`](#companycontactslist)
- [`companyContacts.deleteContact`](#companycontactsdeletecontact)
- [`companyContacts.deleteCompany`](#companycontactsdeletecompany)
- [`companyContacts.updateNotes`](#companycontactsupdatenotes)

#### `companyContacts.lookup`

```ts
lookup(website: string, companyName: string, place?: LookupPlace): Promise<LookupResult>;
```

Crawl the company's own website (a few same-host contact/imprint/team
pages) and, when a Hunter.io key is set, query Hunter for its domain
(`company_contacts_lookup` in
`apps/desktop/src-tauri/src/commands/company_contacts_lookup.rs`). Only
`http(s)` websites are accepted. Never guesses addresses.

With `place`, public company registers (France, Norway, and the UK when a
Companies House key is saved) are also queried: an entry is used only when
its normalised name equals `companyName` and its postcode or city matches.
Wikidata is always consulted by the website's registrable domain.

#### `companyContacts.save`

```ts
save(company: CompanyInput, contact: ContactInput): Promise<SavedCompanyContact>;
```

Save a contact under its company, creating the company on first use
(`company_contacts_save`). Returns the stored contact with its new id.

#### `companyContacts.createCompany`

```ts
createCompany(name: string, website: string): Promise<number>;
```

The saved company for `name` and a CONFIRMED `website`, created without a
contact when none exists (`company_contacts_create_company`). A company
already saved under the same normalized name or the same registrable
website domain is reused (it receives the website if it had none), so a
repeat call returns the same id. Rejects a missing or non-`http(s)` website.

#### `companyContacts.list`

```ts
list(): Promise<SavedCompany[]>;
```

Every saved company with its contacts (`company_contacts_list`).

#### `companyContacts.deleteContact`

```ts
deleteContact(id: number): Promise<void>;
```

Delete one saved contact (`company_contacts_delete_contact`).

#### `companyContacts.deleteCompany`

```ts
deleteCompany(id: number): Promise<void>;
```

Delete a saved company and, by cascade, all its contacts (`company_contacts_delete_company`).

#### `companyContacts.updateNotes`

```ts
updateNotes(contactId: number, notes: string): Promise<void>;
```

Replace the free-text notes of one saved contact (`company_contacts_update_notes`).

### Channels — `companyContacts`

`COMPANY_CONTACTS_CHANNELS` in `packages/shared/src/ipc/contracts/companyContacts.ts`:

| Key             | Channel                          |
| --------------- | -------------------------------- |
| `lookup`        | `company_contacts:lookup`        |
| `save`          | `company_contacts:save`          |
| `createCompany` | `company_contacts:createCompany` |
| `list`          | `company_contacts:list`          |
| `deleteContact` | `company_contacts:deleteContact` |
| `deleteCompany` | `company_contacts:deleteCompany` |
| `updateNotes`   | `company_contacts:updateNotes`   |

### Types — `companyContacts`

Declared in `packages/shared/src/ipc/contracts/companyContacts.ts`.

```ts
/** One contact candidate found by a lookup. */
export interface LookupContact {
  /** `person` carries a name/role; `inbox` is a generic address (info@, hr@). */
  kind: 'person' | 'inbox';
  name?: string | null;
  role?: string | null;
  email?: string | null;
  /**
   * Where it was found: the company's own site, the optional Hunter.io lookup,
   * a public company register (FR, NO, or UK with the user's Companies House
   * key) or Wikidata. Register and Wikidata rows are named people without an email.
   */
  source: 'website' | 'hunter' | 'registry' | 'wikidata';
  /** The page (or API) the contact came from. */
  sourceUrl: string;
  /** Hunter's 0-100 confidence, when the source provides one. */
  confidence?: number | null;
  /** Hunter's `verification.status` as given (`valid`, `accept_all`, `unknown`, …); only Hunter rows carry it. */
  verification?: string | null;
}

/** Where the company is, for the register sources of {@link CompanyContactsContract.lookup}. All optional; invalid parts are ignored. */
export interface LookupPlace {
  /** ISO 3166-1 alpha-2, e.g. `FR`. */
  countryCode?: string;
  postcode?: string;
  city?: string;
}

/**
 * Stable code of one non-fatal lookup problem (the renderer owns the wording).
 * - `timeBudget`: the website crawl ran out of time; `detail` = pages checked.
 * - `portNotAllowed`: a page link used a non-web port and was skipped; `source` = page.
 * - `robotsDisallowed`: the site's robots.txt forbids reading a page, so it was skipped; `source` = page.
 * - `robotsUnreadable`: robots.txt could not be read, so a page was not visited; `source` = page.
 * - `pageFailed`: a page could not be fetched; `source` = page, `detail` = reason (e.g. `HTTP 404`).
 * - `extractionFailed`: reading contacts out of the fetched pages failed.
 * - `invalidWebsite`: the website address is not a valid URL.
 * - `sourceTimedOut`: a register, Wikidata or Hunter took too long and was skipped; `source` = which.
 * - `sourceFailed`: a register, Wikidata or Hunter request failed; `source` = which, `detail` = HTTP status or reason.
 * - `keyInvalid`: the saved API key was rejected (Hunter, Companies House); `source` = which.
 * - `rateLimited`: the service's rate limit or quota is used up (Hunter, Companies House); `source` = which.
 * - `accessRefused`: Hunter refused the request (e.g. a blocked free-plan account); `source` = Hunter.
 * - `ambiguousMatch`: no single register or Wikidata entry matched the company with confidence, so none was used; `source` = which.
 * - `officersIncomplete`: Companies House returned more officers than one page holds and none was active, so the list may be incomplete; `source` = Companies House.
 * - `namesNoProvider`: finding names needs an AI provider and none is usable, so only emails were found.
 * - `namesTimedOut`: the AI name step ran out of time, so only emails were found.
 * - `namesFailed`: the AI name step failed; `detail` = sanitized reason.
 */
export type LookupWarningCode =
  | 'timeBudget'
  | 'portNotAllowed'
  | 'robotsDisallowed'
  | 'robotsUnreadable'
  | 'pageFailed'
  | 'extractionFailed'
  | 'invalidWebsite'
  | 'sourceTimedOut'
  | 'sourceFailed'
  | 'keyInvalid'
  | 'rateLimited'
  | 'accessRefused'
  | 'ambiguousMatch'
  | 'officersIncomplete'
  | 'namesNoProvider'
  | 'namesTimedOut'
  | 'namesFailed';

/** A non-fatal lookup problem. `source` and `detail` are untranslated diagnostics shown as-is. */
export interface LookupWarning {
  code: LookupWarningCode;
  /** What it is about: a register / service name or a page (`host/path`). */
  source?: string;
  /** Short diagnostic: HTTP status, count or sanitized reason. */
  detail?: string;
}

/** Result of {@link CompanyContactsContract.lookup}. */
export interface LookupResult {
  contacts: LookupContact[];
  /** Pages of the company's site that were fetched. */
  pagesVisited: string[];
  /** Non-fatal problems (a page that failed, Hunter unavailable, …). */
  warnings: LookupWarning[];
}

/** A company the user saved contacts under. On input only `name` is required; empty string = absent. */
export interface CompanyRecord {
  id: number;
  name: string;
  website: string;
  address: string;
  lat: number | null;
  lon: number | null;
  /** Matched OpenStreetMap tag (`key=value`) or empty. */
  category: string;
  osmUrl: string;
  createdAt: number;
}

/** A saved company contact. `source` is where the address came from (`osm` = the company's OpenStreetMap tags). */
export interface SavedCompanyContact {
  id: number;
  companyId: number;
  name: string;
  role: string;
  email: string;
  source: 'website' | 'hunter' | 'manual' | 'osm' | 'registry' | 'wikidata';
  sourceUrl: string;
  notes: string;
  createdAt: number;
}

/** Company payload for save: only `name` is required. */
export type CompanyInput = { name: string } & Partial<Omit<CompanyRecord, 'name'>>;

/** Contact payload for save: only `source` is required. */
export type ContactInput = Pick<SavedCompanyContact, 'source'> &
  Partial<Omit<SavedCompanyContact, 'source'>>;

/** A saved company with its contacts. */
export interface SavedCompany {
  company: CompanyRecord;
  contacts: SavedCompanyContact[];
}
```

---

## `companyOverview`

Company-overview namespace: the read-time join of everything the app holds
about one company by name (applications, Jobs postings, outreach, watched
boards, the saved company), and website suggestions for a company that has no
website yet. Company facts only; nothing is stored here.

Contract: `CompanyOverviewContract` in `packages/shared/src/ipc/contracts/companyOverview.ts`

### Methods — `companyOverview`

- [`companyOverview.get`](#companyoverviewget)
- [`companyOverview.suggestWebsite`](#companyoverviewsuggestwebsite)

#### `companyOverview.get`

```ts
get(name: string): Promise<CompanyOverview>;
```

The overview of the company called `name` (`company_overview` in
`apps/desktop/src-tauri/src/commands/company_overview.rs`). Records of other
stores match when their company name normalizes to the same key as `name`,
or to the name of a saved company on the same website domain. Each list is
capped at 50 rows. Rejects an empty or over-long name.

#### `companyOverview.suggestWebsite`

```ts
suggestWebsite(name: string): Promise<WebsiteSuggestions>;
```

Candidate websites for `name` (`company_website_suggest`): the registrable
domain of its own apply links unless that is a job board, and the official
website of the one Wikidata item labelled exactly `name`. Empty, with no
request, when the company already has a saved website. Best-effort: a
failed request gives fewer suggestions plus a warning, never an error. The
user confirms a suggestion before anything is saved.

### Channels — `companyOverview`

`COMPANY_OVERVIEW_CHANNELS` in `packages/shared/src/ipc/contracts/companyOverview.ts`:

| Key              | Channel                           |
| ---------------- | --------------------------------- |
| `get`            | `company_overview:get`            |
| `suggestWebsite` | `company_overview:suggestWebsite` |

### Types — `companyOverview`

Declared in `packages/shared/src/ipc/contracts/companyOverview.ts`.

```ts
/** One application of the company. */
export interface OverviewApplication {
  id: string;
  title: string;
  /** The application status id (`saved`, `applied`, `screening`, ...). */
  status: string;
  /** Epoch ms: when it was applied, else when it was created. */
  date: number;
  /** Empty for a manual application without a link. */
  jobUrl: string;
}

/** One job posting of the company that is in the Jobs list now. */
export interface OverviewPosting {
  id: string;
  url: string;
  title: string;
  location?: string;
  /** Epoch ms, when the board gave one. */
  postedAt?: number;
  /** The board it came from. */
  board: string;
}

/** One outreach row (referral, recruiter or hiring-manager contact). */
export interface OverviewOutreach {
  id: string;
  name: string;
  role: string;
  /** `draft` | `sent` | `replied`. */
  status: string;
  /** Empty for a row without a posting. */
  jobUrl: string;
  /** `referral` | `recruiter` | `hiring_manager` | `follow_up` | `thank_you` | `cold_intro`. */
  purpose: string;
  /** Cold-intro recipient address; empty when unset (older rows, non-email outreach). */
  recipientEmail: string;
}

/** A job board the company is known on; `starred` means Autopilot tracks it. */
export interface OverviewWatched {
  atsKind: string;
  slug: string;
  starred: boolean;
}

/** Everything the app knows about one company, joined by name when asked. */
export interface CompanyOverview {
  /** The normalized name records are matched on. */
  key: string;
  /** The most common spelling among the matching records. */
  displayName: string;
  /** The saved company (`companyContacts`) for this company, if there is one. */
  savedCompanyId?: number;
  /** Its saved website, if it has one. */
  website?: string;
  applications: OverviewApplication[];
  postings: OverviewPosting[];
  outreach: OverviewOutreach[];
  watched: OverviewWatched[];
}

/** Where a suggested website came from: an apply link of the company, or Wikidata. */
export type WebsiteSuggestionSource = 'applyUrl' | 'wikidata';

export interface WebsiteSuggestion {
  /** An `http(s)` address, a bare domain without a path. */
  url: string;
  source: WebsiteSuggestionSource;
}

/** Result of {@link CompanyOverviewContract.suggestWebsite}. */
export interface WebsiteSuggestions {
  /** At most three, one per registrable domain. */
  suggestions: WebsiteSuggestion[];
  /** Non-fatal problems of the Wikidata request, same codes as company research. */
  warnings: ResearchWarning[];
}
```

### Referenced types — `companyOverview`

- `packages/shared/src/ipc/contracts/companyResearch.ts` — `ResearchWarning`

---

## `companyResearch`

Company-research namespace: on-demand research of one saved company (its own
site, open roles, Wikidata facts, GDELT news, GitHub organisation, an AI brief
and a résumé fit), cached in the company-contacts store. Company facts only:
no people profiling, no social or review sites, no guessed addresses.

Contract: `CompanyResearchContract` in `packages/shared/src/ipc/contracts/companyResearch.ts`

### Methods — `companyResearch`

- [`companyResearch.run`](#companyresearchrun)
- [`companyResearch.get`](#companyresearchget)
- [`companyResearch.translateBrief`](#companyresearchtranslatebrief)

#### `companyResearch.run`

```ts
run(companyId: number, resumeId?: string): Promise<CompanyResearch>;
```

Research a saved company now and cache the result; running again refreshes
it (`company_research_run` in
`apps/desktop/src-tauri/src/commands/company_research.rs`). Needs a saved
company with a website; rejects otherwise. Every source is best-effort: a
failure is a warning in the result, not an error. The whole run is bounded
by one deadline. `resumeId` picks the résumé the fit compares; it falls
back to the default document.

#### `companyResearch.get`

```ts
get(companyId: number): Promise<CompanyResearch | null>;
```

The cached research of a saved company, or `null` if it was never run (`company_research_get`).

#### `companyResearch.translateBrief`

```ts
translateBrief(companyId: number, language: string): Promise<ResearchBrief>;
```

The cached brief of a saved company translated into `language` (a BCP-47 primary subtag such as
`en`) by the active AI provider (`company_research_translate_brief`). Not stored. Rejects when
there is no cached brief or no usable provider. Hook source links are kept as-is.

### Channels — `companyResearch`

`COMPANY_RESEARCH_CHANNELS` in `packages/shared/src/ipc/contracts/companyResearch.ts`:

| Key              | Channel                            |
| ---------------- | ---------------------------------- |
| `run`            | `company_research:run`             |
| `get`            | `company_research:get`             |
| `translateBrief` | `company_research:translate_brief` |

### Types — `companyResearch`

Declared in `packages/shared/src/ipc/contracts/companyResearch.ts`.

```ts
/** A concrete email opener grounded in one fetched page of the company's own site. */
export interface ResearchHook {
  text: string;
  /** The page the opener came from. */
  sourceUrl: string;
}

/** What the company says about itself, condensed by one AI call over its own pages. */
export interface ResearchBrief {
  /** What the company does, 2-3 sentences. */
  summary: string;
  products: string[];
  customers: string[];
  techStack: string[];
  values: string[];
  locations: string[];
  /** 2-3 openers for a cold email, each with the page it came from. */
  hooks: ResearchHook[];
}

/** The brief and open roles compared with the user's résumé. Claims rest on the résumé only. */
export interface ResearchFit {
  /** Where the résumé matches what the company does or hires for. */
  overlaps: string[];
  /** What the company or its roles emphasise that the résumé does not show. */
  gaps: string[];
  /** One sentence on how the candidate could position themselves. */
  angle: string;
  /** The document the comparison used. */
  resumeId: string;
}

/** One open position on the company's job board. */
export interface ResearchRole {
  title: string;
  /** Empty when the board gave none. */
  location: string;
  url: string;
}

/** Open roles of a job board linked from the company's own site. */
export interface ResearchOpenRoles {
  /** Board registry id (e.g. `greenhouse`); with `slug` it is what "Watch" stars. */
  ats: string;
  slug: string;
  /** The link on the company's site that revealed the board. */
  boardUrl: string;
  /** How many roles the board listed; `roles` is capped. */
  total: number;
  roles: ResearchRole[];
}

/** Wikidata facts of the item matched by the company's website. Every field may be absent. */
export interface ResearchFacts {
  wikidataUrl: string;
  foundedYear: number | null;
  employees: number | null;
  industries: string[];
  parent: string | null;
}

/** A recent news article that names the company (GDELT). */
export interface ResearchNewsItem {
  title: string;
  url: string;
  /** `YYYY-MM-DD`, empty when the source gave none. */
  date: string;
  domain: string;
}

/** A recently pushed public repository of the company's GitHub organisation. */
export interface ResearchRepo {
  name: string;
  url: string;
  description: string;
  /** Empty when GitHub detected none. */
  language: string;
  /** `YYYY-MM-DD` of the last push. */
  pushed: string;
}

/** The GitHub organisation linked from the company's own site (never found by name). */
export interface ResearchGithubOrg {
  login: string;
  url: string;
  description: string;
  publicRepos: number;
  /** Languages of the recent repositories, most used first. */
  languages: string[];
  /** The most recently pushed repositories (at most 5). */
  repos: ResearchRepo[];
}

/**
 * Stable code of one non-fatal research problem (the renderer owns the wording).
 * A failed source is always a warning, never a failed run.
 * - `timeBudget`: the website crawl ran out of time; `detail` = pages checked.
 * - `portNotAllowed`: a page link used a non-web port and was skipped; `source` = page.
 * - `robotsDisallowed`: the site's robots.txt forbids reading a page, so it was skipped; `source` = page.
 * - `robotsUnreadable`: robots.txt could not be read, so a page was not visited; `source` = page.
 * - `pageFailed`: a page could not be fetched; `source` = page, `detail` = reason (e.g. `HTTP 404`).
 * - `invalidWebsite`: the website address is not a valid URL.
 * - `sourceTimedOut`: a source took too long and was skipped; `source` = Wikidata, GDELT, GitHub or `job board`.
 * - `sourceFailed`: a source request failed; `source` = which (a job board is named by its id), `detail` = HTTP status or reason.
 * - `rateLimited`: a source's rate limit is used up (GitHub, GDELT); `source` = which.
 * - `ambiguousMatch`: more than one Wikidata entry matched the website, so no facts were used.
 * - `briefNoProvider`: the brief needs an AI provider and none is usable.
 * - `briefTimedOut`: the brief step ran out of time.
 * - `briefFailed`: the brief step failed; `detail` = sanitized reason.
 * - `fitNoProvider`: the fit step needs an AI provider and none is usable.
 * - `fitNoResume`: the fit step needs a résumé and the user has none.
 * - `fitTimedOut`: the fit step ran out of time.
 * - `fitFailed`: the fit step failed; `detail` = sanitized reason.
 */
export type ResearchWarningCode =
  | 'timeBudget'
  | 'portNotAllowed'
  | 'robotsDisallowed'
  | 'robotsUnreadable'
  | 'pageFailed'
  | 'invalidWebsite'
  | 'sourceTimedOut'
  | 'sourceFailed'
  | 'rateLimited'
  | 'ambiguousMatch'
  | 'briefNoProvider'
  | 'briefTimedOut'
  | 'briefFailed'
  | 'fitNoProvider'
  | 'fitNoResume'
  | 'fitTimedOut'
  | 'fitFailed';

/** A non-fatal research problem. `source` and `detail` are untranslated diagnostics shown as-is. */
export interface ResearchWarning {
  code: ResearchWarningCode;
  /** What it is about: a source name or a page (`host/path`). */
  source?: string;
  /** Short diagnostic: HTTP status, count or sanitized reason. */
  detail?: string;
}

/** Everything one research run found about a saved company. Absent parts are `null` / empty and explained by `warnings`. */
export interface CompanyResearch {
  /** Epoch ms of the run. */
  fetchedAt: number;
  /** The website that was researched. */
  website: string;
  /** Pages of the company's site that were read. */
  pagesVisited: string[];
  brief: ResearchBrief | null;
  fit: ResearchFit | null;
  openRoles: ResearchOpenRoles | null;
  facts: ResearchFacts | null;
  news: ResearchNewsItem[];
  github: ResearchGithubOrg | null;
  warnings: ResearchWarning[];
  /**
   * Set when this run produced no brief or fit and the ones shown were kept from an earlier run:
   * the epoch ms they were generated. Every other section is fresh as of `fetchedAt`.
   */
  aiFetchedAt?: number | null;
  /**
   * Primary language subtag of the company site's home page (`de` for `de-DE`), read from
   * `<html lang>` during the crawl. Null when unreadable or in research cached before this field.
   */
  siteLanguage?: string | null;
}
```

---

## `contactProfile`

The candidate's stored contact fields (name, email, phone, location, LinkedIn,
GitHub, website, custom links), localized per language.

It seeds the header of every generated document. It does not police it: at
export time the document text owns the résumé header, and the profile is the
fallback for an empty one (ADR-0021).

Contract: `ContactProfileContract` in `packages/shared/src/ipc/contracts/contactProfile.ts`

### Methods — `contactProfile`

- [`contactProfile.get`](#contactprofileget)
- [`contactProfile.set`](#contactprofileset)
- [`contactProfile.headerLine`](#contactprofileheaderline)

#### `contactProfile.get`

```ts
get(): Promise<ContactProfile>;
```

#### `contactProfile.set`

```ts
set(profile: ContactProfile): Promise<{ success: true }>;
```

Rejects on failure (unmanaged store, invalid payload, storage error) —
there is no in-band `{ error }` shape to inspect. A Tauri command
returning `Result` rejects the invoke promise on `Err`, which is what
lets `useSaveContactProfile`'s `onError` fire; an in-band error field
that no caller reads is a silent, permanent save failure.

#### `contactProfile.headerLine`

```ts
headerLine(lang: string): Promise<string>;
```

The stored profile's header contact line as markdown, localized for `lang`
— built by the single shared `ContactProfile::header_markdown` (Rust), never
re-implemented here, so the ordering rules can't drift between the two
languages. `''` when the profile has nothing to contribute.

### Channels — `contactProfile`

`CONTACT_PROFILE_CHANNELS` in `packages/shared/src/ipc/contracts/contactProfile.ts`:

| Key          | Channel                       |
| ------------ | ----------------------------- |
| `get`        | `contact_profile_get`         |
| `set`        | `contact_profile_set`         |
| `headerLine` | `contact_profile_header_line` |

### Types — `contactProfile`

Declared in `packages/shared/src/ipc/contracts/contactProfile.ts`.

```ts
/**
 * Contact profile — the single source of truth for the document header contact
 * line (name fields → clickable links), localized per language. Built from the
 * named fields here, never scavenged from the résumé's link pool, so a company
 * link can't displace the candidate's own profile / site.
 */

/** A free-text value with optional per-language (ISO-639-1) overrides. */
export interface LocalizedText {
  /** Value used when no language override matches. */
  default: string;
  /** ISO-639-1 (`de`, `en`, …) → localized value. */
  byLang?: Record<string, string>;
}

/** One additional labelled link beyond the named platform fields. */
export interface ContactLink {
  label: string;
  url: string;
}

/** Header contact fields, by name. Every field is optional. */
export interface ContactProfile {
  fullName?: string;
  email?: string;
  phone?: string;
  location?: LocalizedText;
  linkedin?: string;
  github?: string;
  website?: string;
  extraLinks?: ContactLink[];
  /**
   * Optional candidate photo as a `data:image/…;base64,…` URL produced by the
   * photo-upload control (decoded, square-cropped, downscaled, EXIF-stripped).
   * File paths are never accepted. Stored locally; leaves the device only in app
   * backups and opt-in self-hosted sync (never to an AI provider or agent).
   */
  photo?: string;
}
```

---

## `credentials`

Contract: `CredentialsContract` in `packages/shared/src/ipc/contracts/credentials.ts`

### Methods — `credentials`

- [`credentials.available`](#credentialsavailable)

#### `credentials.available`

```ts
available(): Promise<boolean>;
```

Whether the OS supports encrypted secret storage. Board logins use browser
sessions (`boards.*`), so there is no password CRUD here; this only gates
the encryption-availability warning.

### Channels — `credentials`

`CREDENTIALS_CHANNELS` in `packages/shared/src/ipc/contracts/credentials.ts`:

| Key         | Channel                 |
| ----------- | ----------------------- |
| `available` | `credentials:available` |

---

## `data`

Full app-data backup & restore (all persistent stores).

Contract: `DataContract` in `packages/shared/src/ipc/contracts/data.ts`

### Methods — `data`

- [`data.export`](#dataexport)
- [`data.import`](#dataimport)

#### `data.export`

```ts
export(): Promise<{ success: boolean; filePath?: string; error?: string }>;
```

Export all user data to a user-chosen JSON file.

#### `data.import`

```ts
import(): Promise<{
    success: boolean;
    /** True when one or more stores failed to restore (others may have succeeded). */
    partial?: boolean;
    imported?: Record<string, number | { error: string }>;
    error?: string;
  }>;
```

Restore all user data from a user-chosen backup file (replace semantics).

### Channels — `data`

`DATA_CHANNELS` in `packages/shared/src/ipc/contracts/data.ts`:

| Key      | Channel       |
| -------- | ------------- |
| `export` | `data:export` |
| `import` | `data:import` |

---

## `dedup`

Cross-board dedup (ADR-029): the renderer's only write into the clustering
feature. Clustering itself is recomputed in Rust at every ingest and is never
driven from here — the UI groups rows by the opaque `clusterId`/member keys
the backend attaches and, on a user "not a duplicate" action, echoes those
keys straight back through `DedupContract.markNotDuplicate`.

Contract: `DedupContract` in `packages/shared/src/ipc/contracts/dedup.ts`

### Methods — `dedup`

- [`dedup.markNotDuplicate`](#dedupmarknotduplicate)

#### `dedup.markNotDuplicate`

```ts
markNotDuplicate(
    req: DedupMarkNotDuplicateRequest
  ): Promise<{ success: true } | { error: string }>;
```

Record a "not a duplicate" verdict: `memberKey` is split from each of
`otherKeys` (opaque canonical job keys taken from a cluster's members). The
pair tombstones persist, so the split survives every re-scrape. Pass
`autopilotId` when splitting within an autopilot found-jobs view so that
record's annotations are recomputed too.

The command RESOLVES (never rejects) an `{ error }` union on failure — Tauri
turns the backend's `json!({"error": ...})` into a resolved value — so the
renderer must narrow this union and throw (see `useMarkNotDuplicate`),
mirroring `AiContract.setActiveProvider`.

### Channels — `dedup`

`DEDUP_CHANNELS` in `packages/shared/src/ipc/contracts/dedup.ts`:

| Key                | Channel                  |
| ------------------ | ------------------------ |
| `markNotDuplicate` | `dedup:markNotDuplicate` |

### Referenced types — `dedup`

- `packages/shared/src/schemas/index.ts` — `DedupMarkNotDuplicateRequest`

---

## `dialog`

Contract: `DialogContract` in `packages/shared/src/ipc/contracts/dialog.ts`

### Methods — `dialog`

- [`dialog.openFiles`](#dialogopenfiles)

#### `dialog.openFiles`

```ts
openFiles(opts?: {
    multiple?: boolean;
    filters?: Array<{ name: string; extensions: string[] }>;
  }): Promise<string[]>;
```

### Channels — `dialog`

`DIALOG_CHANNELS` in `packages/shared/src/ipc/contracts/dialog.ts`:

| Key         | Channel             |
| ----------- | ------------------- |
| `openFiles` | `dialog:open-files` |

---

## `discovery`

Discovery namespace (ADR-030 §f): reads over the discovered-companies store
that backs the ScrapeForm slug typeahead and the watched-company autopilot
target.

Contract: `DiscoveryContract` in `packages/shared/src/ipc/contracts/discovery.ts`

### Methods — `discovery`

- [`discovery.searchCompanies`](#discoverysearchcompanies)
- [`discovery.setStarred`](#discoverysetstarred)
- [`discovery.watched`](#discoverywatched)

#### `discovery.searchCompanies`

```ts
searchCompanies(req: DiscoverySearchRequest): Promise<DiscoveredCompany[]>;
```

Typeahead search over slug + display name (case-insensitive), starred first
then by most-seen. Debouncing is the UI's job.

#### `discovery.setStarred`

```ts
setStarred(req: DiscoveryStarRequest): Promise<{ success: true } | { error: string }>;
```

Star / unstar a company (materializing a curated-seed row if it was never
organically seen). RESOLVES an `{ error }` union on failure — Tauri turns the
backend's `json!({"error": ...})` into a resolved value — so the hook must
narrow it and throw (mirrors `DedupContract.markNotDuplicate`; #756 lesson).

#### `discovery.watched`

```ts
watched(): Promise<DiscoveredCompany[]>;
```

Every watched (starred) company.

### Channels — `discovery`

`DISCOVERY_CHANNELS` in `packages/shared/src/ipc/contracts/discovery.ts`:

| Key               | Channel                     |
| ----------------- | --------------------------- |
| `searchCompanies` | `discovery:searchCompanies` |
| `setStarred`      | `discovery:setStarred`      |
| `watched`         | `discovery:watched`         |

### Types — `discovery`

Declared in `packages/shared/src/ipc/contracts/discovery.ts`.

```ts
/**
 * A passively-harvested (or curated-seed) ATS company (ADR-030). `extract_ats_ref`
 * pulls `(atsKind, slug)` out of every scraped/imported posting URL; starred rows
 * are the user's "watched companies" that a `watchedCompaniesOnly` autopilot
 * resolves at run time.
 */
export interface DiscoveredCompany {
  /** Registry board id (`greenhouse`, `lever`, `ashby`, …). */
  atsKind: string;
  /** Company slug — casing is preserved (Ashby tokens are case-sensitive). */
  slug: string;
  /** Display name backfilled from the posting's company, when known. */
  displayName?: string;
  /** How many postings this slug has been seen in. */
  seenCount: number;
  /** Whether the user has starred it (a "watched company"). */
  starred: boolean;
  /** Provenance: `scrape | extension | seed` (free-text for future feeders). */
  source: string;
}
```

### Referenced types — `discovery`

- `packages/shared/src/schemas/index.ts` — `DiscoverySearchRequest`, `DiscoveryStarRequest`

---

## `documents`

Contract: `DocumentsContract` in `packages/shared/src/ipc/contracts/documents.ts`

### Methods — `documents`

- [`documents.list`](#documentslist)
- [`documents.getText`](#documentsgettext)
- [`documents.import`](#documentsimport)
- [`documents.recommendTemplate`](#documentsrecommendtemplate)
- [`documents.remove`](#documentsremove)
- [`documents.setDefault`](#documentssetdefault)
- [`documents.setBase`](#documentssetbase)
- [`documents.setTitle`](#documentssettitle)
- [`documents.exportDocument`](#documentsexportdocument)
- [`documents.exportAndSave`](#documentsexportandsave)
- [`documents.renderPreviewImages`](#documentsrenderpreviewimages)

#### `documents.list`

```ts
list(): Promise<DocumentRecord[]>;
```

#### `documents.getText`

```ts
getText(id: string): Promise<string>;
```

Fetch the stored extracted text for one document by id. Returns the empty
string when the document is missing or has no text (never rejects), so a
caller can safely seed a generator without a missing-doc guard.

#### `documents.import`

```ts
import(req: DocumentImportRequest): Promise<{
    id: string;
    success: boolean;
    review?: StructuredResume;
    contactConflicts?: ContactFieldConflict[];
    suggestedContact?: ContactProfile;
  }>;
```

#### `documents.recommendTemplate`

```ts
recommendTemplate(req: TemplateRecommendSignals): Promise<TemplateRecommendation>;
```

Suggest a template + locale from the generation metadata signals.

#### `documents.remove`

```ts
remove(id: string): Promise<void>;
```

Permanently delete this document (résumé/cover-letter/etc.) from the store — no undo.

#### `documents.setDefault`

```ts
setDefault(id: string): Promise<void>;
```

Make this document the default résumé (the single fallback when nothing else is chosen).

#### `documents.setBase`

```ts
setBase(id: string, isBase: boolean): Promise<void>;
```

Mark or unmark a document as a base résumé (one per role). Unmarking drops
that résumé's sticky per-job picks. Rejects for an unknown id.

#### `documents.setTitle`

```ts
setTitle(id: string, title: string): Promise<void>;
```

Rename a document — the title names the role. The title is trimmed; blank or
over 512 characters rejects, as does an unknown id.

#### `documents.exportDocument`

```ts
exportDocument(req: BaseExportRequest): Promise<{
    data: number[];
    mimeType: string;
    filename: string;
    report?: ExportReport;
    /** Strict "what an ATS sees" reading of the exported résumé (PDF/DOCX); absent for TXT and cover letters. Advisory. */
    atsView?: AtsView;
  }>;
```

#### `documents.exportAndSave`

```ts
exportAndSave(req: BaseExportRequest, generationId?: string): Promise<string>;
```

Render, ask the user where to save, and write the file; resolves to the saved path.
`generationId` (optional) is the id of the `ai_generations` record whose export this
is: once a PDF/DOCX is saved, that record remembers the template used, which feeds the
template grouping of `insights.outcomes`. Recording is best-effort bookkeeping: a plain
text (TXT) export never records and leaves any existing template unchanged, and an
unknown or deleted id records nothing. A successful save does not guarantee the
template was recorded. Omit it for an export that belongs to no generation.

#### `documents.renderPreviewImages`

```ts
renderPreviewImages(req: BaseExportRequest): Promise<{ pages: string[]; mimeType: string }>;
```

Render the same document to per-page images for the live preview, shown via
`<img>` (CSP `img-src 'self' data: blob:`) instead of the PDF→iframe path.
Takes the same request fields as `exportDocument` (`format` is ignored
— the preview always emits SVG) and renders the identical model + Typst
world, so preview fidelity matches export. `pages` is one SVG document string
per page; `mimeType` is always `image/svg+xml`. Called imperatively (no React
Query key) — the preview is requested on demand, like an export.

### Channels — `documents`

`DOCUMENTS_CHANNELS` in `packages/shared/src/ipc/contracts/documents.ts`:

| Key                   | Channel                           |
| --------------------- | --------------------------------- |
| `list`                | `documents:list`                  |
| `getText`             | `documents:get_text`              |
| `import`              | `documents:import`                |
| `recommendTemplate`   | `documents:recommend_template`    |
| `remove`              | `documents:remove`                |
| `setBase`             | `documents:set_base`              |
| `setTitle`            | `documents:set_title`             |
| `exportDocument`      | `documents:export_document`       |
| `exportAndSave`       | `documents:export_and_save`       |
| `renderPreviewImages` | `documents:render_preview_images` |

`DOCUMENTS_CHANNELS` registers 10 of this namespace's 11 methods; the rest have no entry in it.

### Types — `documents`

Declared in `packages/shared/src/ipc/contracts/documents.ts`.

```ts
/**
 * Bundled résumé font families — MUST match the Rust `FontFamily` enum
 * (export/types.rs, kebab-case serde). A closed set: every face ships with the app.
 */
export type ExportFontFamily = 'calibri' | 'inter' | 'source-serif-4' | 'manrope';

export type TemplateId =
  | 'classic'
  | 'swiss-minimal'
  | 'academic'
  | 'atelier'
  | 'meridian'
  | 'throughline'
  | 'portrait'
  | 'lebenslauf'
  | 'cadence'
  | 'regent'
  | 'cologne-navy'
  | 'aria'
  | 'saffron'
  | 'jake'
  | 'awesome'
  | 'deedy';

/**
 * Cover-letter **layout** (arrangement only) — MUST match the Rust `LetterLayout`
 * enum (export/types.rs, kebab-case serde). A layout owns the letter's
 * composition; the palette and fonts always inherit from the chosen résumé
 * {@link TemplateId}. `classic` (the default) is the original single-`letter.typ`
 * arrangement, so an omitted value renders the pre-layout-picker output. Ignored
 * for résumé exports.
 */
export type LetterLayoutId = 'classic' | 'refined' | 'banded' | 'navy' | 'sidebar' | 'monogram';

export interface BaseExportRequest {
  text: string;
  format: 'docx' | 'pdf' | 'txt';
  documentType: 'resume' | 'cover-letter';
  templateId: TemplateId;
  meta?: ExportMeta;
  /**
   * ATS-safe rendering for **this** document — one flag, read per request, so a
   * résumé and a cover letter exported from the same session can carry different
   * values (each export request holds exactly one document).
   *
   * - Résumé: design-tier templates collapse to a single column and drop the
   *   photo. A documented **no-op** for ATS-tier templates (`single_column.typ`:
   *   "data.opts.ats — ATS flag (no-op for single column)").
   * - Cover letter: reaches the letter renderer as `data.opts.ats`; a decorated
   *   layout drops its decoration — Banded's band, Sidebar's contact rail,
   *   Monogram's initials tile (whose two characters otherwise land in the text
   *   layer in front of the candidate's name). `classic` / `refined` / `navy`
   *   have no decoration to drop, so the flag does nothing for them.
   *
   * The renderer surfaces the toggle wherever the flag can still act on the
   * document on screen (see `shouldClearAtsMode` / `isDecoratedLetterLayout`).
   */
  atsMode?: boolean;
  /** Target market id (`us`, `de`, …); drives the page size (US → Letter, else A4). */
  locale?: string;
  /**
   * Header contact source of truth — named fields rendered as clickable links,
   * localized per language. When present it overrides whatever links the
   * generated text carried, so a company link can't displace a personal profile.
   */
  contact?: ContactProfile;
  /**
   * Per-export **document accent** (ADR 0004): an optional 6-digit hex
   * (`#RRGGBB` or bare `RRGGBB`) recoloring the chosen template's accent.
   * Distinct from the app-UI accent — the backend never reads theme prefs.
   * Omitted (the default) leaves the template palette untouched; a malformed
   * value is ignored by the backend.
   */
  accent?: string;
  /**
   * Per-export **font family** override ({@link ExportFontFamily}) applied to the
   * résumé's name, headings and body; the cover letter inherits it. Omitted keeps
   * the template's own fonts. DOCX falls back to its existing font mapping.
   */
  fontFamily?: ExportFontFamily;
  /**
   * Per-export **body size** override in pt. The backend clamps it to 9–12 and
   * scales the name and section sizes by the same ratio; the cover letter
   * inherits it. Omitted (or non-finite) keeps the template size.
   */
  bodyPt?: number;
  /**
   * Cover-letter **layout** — the arrangement of the letter, independent of the
   * résumé {@link TemplateId} (which still supplies the palette + fonts). Wire
   * name is `letterLayoutId` (matches the Rust `#[serde(rename = "letterLayoutId")]`).
   * Omitted (the default) → the backend renders `classic`. Ignored for résumé
   * exports.
   */
  letterLayoutId?: LetterLayoutId;
}

export type ExportIssueSeverity = 'critical' | 'warning';

/** A single problem found while re-reading an exported document. */
export interface ExportIssue {
  severity: ExportIssueSeverity;
  /** Stable machine code (e.g. `section_order`, `missing_section`). */
  code: string;
  /** Plain-language explanation for the user. */
  message: string;
}

/**
 * Pre-export validation report. Present for PDF/DOCX, absent for TXT. The
 * backend auto-fixes a two-column layout that doesn't survive extraction and
 * blocks the export only when a critical issue survives, so `ok` is `false`
 * only on a hard failure the user must address.
 */
export interface ExportReport {
  ok: boolean;
  /** Whether the returned bytes were rendered in ATS (single-column) mode. */
  atsMode: boolean;
  issues: ExportIssue[];
  /** Human-readable description of each auto-fix that was applied. */
  fixed: string[];
}

export interface CoverLetterExportRequest {
  templateId: TemplateId;
  /** Recipient first/last name — used for salutation. */
  recipientName?: string;
  /** Honorific: "Dr.", "Prof.", "Ms.", etc. — prepended to salutation. */
  recipientTitle?: string;
  recipientCompany?: string;
  /** Multi-line OK — rendered as recipient block. */
  recipientAddress?: string;
  /** Overrides the template's default closing phrase. */
  closingPhrase?: string;
  /** User's professional title — shown in NameAndTitle / ScriptStyle signatures. */
  signatureTitle?: string;
  /** Overrides the app locale for salutation and closing phrase resolution. */
  locale?: 'en' | 'de';
}

export type ConfidenceLevel = 'high' | 'medium' | 'low';

/** Byte span `[start, end)` into the extracted source text. */
export interface SourceSpan {
  start: number;
  end: number;
}

/** One structured-extraction field: value, confidence, and where it was found. */
export interface ResumeField<T> {
  value: T;
  confidence: ConfidenceLevel;
  sourceSpan?: SourceSpan;
}

/** A detected section in the review inventory. */
export interface SectionSummary {
  heading: string;
  /** Canonical kind: `experience`, `skills`, `custom`, … */
  kind: string;
  confidence: ConfidenceLevel;
}

/**
 * Typed view of an imported resume with per-field confidence. Returned by
 * `import` so the renderer can surface low-confidence / missing fields for
 * review before generation. `reviewRequired` flags (never blocks).
 */
export interface StructuredResume {
  name: ResumeField<string>;
  email?: ResumeField<string>;
  phone?: ResumeField<string>;
  location?: ResumeField<string>;
  links: ResumeField<string>[];
  sections: SectionSummary[];
  /** Whole-document confidence (the fast gate). */
  overall: ConfidenceLevel;
  reviewRequired: boolean;
  warnings: string[];
}

/**
 * A single identity field where the imported résumé's contact value conflicts
 * with the saved contact profile (both non-empty, normalized values differ).
 * The import never blocks on these — it still silently fills empty fields — but
 * they are returned so the renderer can let the user resolve each one per-field.
 * `field` is a stable key: `email`, `phone`, `fullName`, `linkedin`, `github`,
 * `website`, or `location`. `current`/`suggested` are the original (un-normalized)
 * values for faithful display.
 */
export interface ContactFieldConflict {
  field: string;
  current: string;
  suggested: string;
}

/** Signals the recommender reads — a subset of the generation metadata. */
export interface TemplateRecommendSignals {
  jobTitle?: string;
  /** `junior | mid | senior | lead | executive` */
  candidateSeniority?: string;
  topRequirements?: string[];
  resumeLanguage?: string;
  jobAdLanguage?: string;
  /** Job ad's target country/market (`us`, `de`, `gb`, …); wins over language. */
  targetCountry?: string;
}

/** A template + locale suggestion with a printed reason. Always overridable. */
export interface TemplateRecommendation {
  templateId: TemplateId;
  /** Market id (`us`, `dach`, `en`, …). */
  locale: string;
  atsSuggested: boolean;
  rationale: string;
}
```

### Referenced types — `documents`

- `packages/shared/src/ipc/contracts/contactProfile.ts` — `ContactProfile`
- `packages/shared/src/ipc/contracts/export.ts` — `AtsView`
- `packages/shared/src/schemas/index.ts` — `DocumentImportRequest`
- `packages/shared/src/types/index.ts` — `DocumentRecord`

---

## `emailWatch`

Contract: `EmailWatchContract` in `packages/shared/src/ipc/contracts/emailWatch.ts`

### Methods — `emailWatch`

- [`emailWatch.status`](#emailwatchstatus)
- [`emailWatch.connect`](#emailwatchconnect)
- [`emailWatch.disconnect`](#emailwatchdisconnect)
- [`emailWatch.setEnabled`](#emailwatchsetenabled)
- [`emailWatch.setAutoWriteEnabled`](#emailwatchsetautowriteenabled)
- [`emailWatch.checkNow`](#emailwatchchecknow)

#### `emailWatch.status`

```ts
status(): Promise<EmailWatchStatus>;
```

#### `emailWatch.connect`

```ts
connect(req: EmailWatchConnectRequest): Promise<EmailWatchStatus>;
```

Validates by a real IMAP LOGIN + SELECT INBOX before persisting.

#### `emailWatch.disconnect`

```ts
disconnect(): Promise<EmailWatchStatus>;
```

Removes the keychain app password and clears the account row.

#### `emailWatch.setEnabled`

```ts
setEnabled(enabled: boolean): Promise<EmailWatchStatus>;
```

#### `emailWatch.setAutoWriteEnabled`

```ts
setAutoWriteEnabled(enabled: boolean): Promise<EmailWatchStatus>;
```

The v2 auto-write opt-in — see `EmailWatchStatus.autoWriteEnabled`.
Echoes the fresh status back, like every other mutating call here.

#### `emailWatch.checkNow`

```ts
checkNow(): Promise<EmailWatchStatus>;
```

Runs a real fetch+parse+match+notify pass now (the same pass the
background poller runs). Rejects if a check already ran too recently.

### Channels — `emailWatch`

`EMAIL_WATCH_CHANNELS` in `packages/shared/src/ipc/contracts/emailWatch.ts`:

| Key                   | Channel                          |
| --------------------- | -------------------------------- |
| `status`              | `emailWatch:status`              |
| `connect`             | `emailWatch:connect`             |
| `disconnect`          | `emailWatch:disconnect`          |
| `setEnabled`          | `emailWatch:setEnabled`          |
| `setAutoWriteEnabled` | `emailWatch:setAutoWriteEnabled` |
| `checkNow`            | `emailWatch:checkNow`            |

### Types — `emailWatch`

Declared in `packages/shared/src/ipc/contracts/emailWatch.ts`.

```ts
/**
 * Email-confirmation watching (Task #23, auto-track Layer C) — IMAP
 * connect/status/enable control surface, plus the poller it gates.
 *
 * The backend validates the address/app-password by a real IMAP `LOGIN` +
 * `SELECT INBOX` before persisting anything (`connect`). Once `enabled`, a
 * backend-owned background poller periodically fetches new INBOX headers,
 * fingerprints them as plausible application-confirmation emails, and
 * fuzzy-matches company/title against the user's saved applications — a
 * match surfaces as a Notification Center card AND (v2, gated by
 * {@link EmailWatchStatus.autoWriteEnabled}) an UNCONFIRMED status write the
 * application's timeline surfaces with Accept/Reject
 * (`applications.acceptStatusEvent`/`rejectStatusEvent`) — never a
 * `confirmed: true` write; adjudication is the whole safety model. `checkNow`
 * runs that SAME pass on-demand, gated by a short server-side min-interval
 * guard (rejects if a check ran too recently) so it can't be used to spam
 * Gmail logins. `appPassword` is write-only: sent once to `connect`, stored
 * in the OS keychain, and never returned or logged.
 */

/** Current connection status. `connected` means an account has been
 *  configured (a successful `connect`), not that a live socket is open —
 *  there is no persistent IMAP connection; each check connects fresh. */
export interface EmailWatchStatus {
  connected: boolean;
  address?: string;
  /** The poller opt-in — default OFF, independent of `connected`. */
  enabled: boolean;
  lastCheckAt?: number;
  /** Timestamp of the most recent email→application match, if any. */
  lastMatchAt?: number;
  /** The v2 auto-write opt-in — default OFF, independent of `enabled`. Not
   *  the primary safeguard even when on: every auto-write always lands
   *  `confirmed: false` regardless of this toggle, requiring the user's own
   *  adjudication; the toggle only decides whether the write happens at
   *  all, in favour of the notify-only v1 behaviour when off. */
  autoWriteEnabled: boolean;
}

export interface EmailWatchConnectRequest {
  address: string;
  appPassword: string;
}
```

---

## `export`

Contract: `ExportContract` in `packages/shared/src/ipc/contracts/export.ts`

### Methods — `export`

- [`export.atsView`](#exportatsview)

#### `export.atsView`

```ts
atsView(path: string): Promise<AtsView>;
```

Read a previously exported résumé PDF or DOCX and return its strict ATS view.
`path` is an absolute path to an existing `.pdf` or `.docx` file no larger than a
résumé import accepts (no `..` segments); anything else is a validation error. Read-only and advisory.

### Channels — `export`

`EXPORT_CHANNELS` in `packages/shared/src/ipc/contracts/export.ts`:

| Key       | Channel           |
| --------- | ----------------- |
| `atsView` | `export:ats_view` |

### Types — `export`

Declared in `packages/shared/src/ipc/contracts/export.ts`.

```ts
/**
 * "What an ATS sees": a strict, rigid-parser reading (Workday/Taleo style) of the
 * text re-extracted from an exported résumé PDF/DOCX.
 *
 * Advisory only: it never blocks or fails an export. Every shape is
 * machine-readable (enums, no prose), so an agent can reason over it directly.
 */

/** Whether the parser could read a field. */
export type AtsStatus = 'found' | 'missing' | 'suspicious';

/**
 * Why a field is `missing` or `suspicious`. Absent when `found`.
 * - `notFound`: no such content in the extracted text.
 * - `unparseable`: date-shaped text that is not a real month/year (`Jan '21`, `03/21`).
 * - `datesInverted`: the end date precedes the start date.
 * - `wrapped`: a phone number was split across two extracted lines.
 * - `nonstandardHeading`: an all-caps heading outside the standard section vocabulary.
 * - `interleaved`: body content was extracted before the header block (two-column interleave).
 */
export type AtsReason =
  'notFound' | 'unparseable' | 'datesInverted' | 'wrapped' | 'nonstandardHeading' | 'interleaved';

/** One extracted field. */
export interface AtsField {
  status: AtsStatus;
  /**
   * What the parser read. Dates are `YYYY-MM`, `YYYY` or (end only) `present`; an
   * unparseable date keeps the text as written. For `readingOrder` it is the first
   * extracted line when interleaved. Absent when nothing was read.
   */
  value?: string;
  /** Set exactly when `status` is not `found`. */
  reason?: AtsReason;
}

/** The contact fields read from the header block. */
export interface AtsContact {
  name: AtsField;
  email: AtsField;
  phone: AtsField;
  location: AtsField;
}

/** Language-independent section bucket of a heading. */
export type AtsSectionKind =
  'summary' | 'experience' | 'education' | 'projects' | 'skills' | 'other';

/**
 * A section heading as the parser sees it. A core kind (`experience`, `education`,
 * `skills`) that no heading maps to appears once with `status: 'missing'` and no `heading`.
 */
export interface AtsSection {
  kind: AtsSectionKind;
  /** The heading text as extracted; absent for a missing core section. */
  heading?: string;
  status: AtsStatus;
  reason?: AtsReason;
}

/** One work-experience entry. */
export interface AtsRole {
  title: AtsField;
  company: AtsField;
  /** Value `YYYY-MM` or `YYYY`. */
  start: AtsField;
  /** Value `YYYY-MM`, `YYYY` or `present`. */
  end: AtsField;
}

/** Field counts over the whole view (contact, reading order, sections, role fields). */
export interface AtsSummary {
  found: number;
  suspicious: number;
  missing: number;
  /** `found + suspicious + missing`. */
  total: number;
}

/** The strict parse view of one exported résumé. */
export interface AtsView {
  contact: AtsContact;
  sections: AtsSection[];
  roles: AtsRole[];
  /**
   * `found` = single-column order. `suspicious` with reason `interleaved` = the first
   * line is a section heading, or the candidate name / email line comes after the
   * first standard heading (what a two-column interleave extracts as). Without the
   * source name (the file command) the name condition is not judged. `missing` with
   * reason `notFound` = no standard heading was found, so no order could be confirmed.
   */
  readingOrder: AtsField;
  summary: AtsSummary;
}
```

---

## `extensionBridge`

Contract: `ExtensionBridgeContract` in `packages/shared/src/ipc/contracts/extensionBridge.ts`

### Methods — `extensionBridge`

- [`extensionBridge.status`](#extensionbridgestatus)
- [`extensionBridge.regenerateToken`](#extensionbridgeregeneratetoken)
- [`extensionBridge.autofillEnabled`](#extensionbridgeautofillenabled)
- [`extensionBridge.setAutofillEnabled`](#extensionbridgesetautofillenabled)
- [`extensionBridge.aiAssistEnabled`](#extensionbridgeaiassistenabled)
- [`extensionBridge.setAiAssistEnabled`](#extensionbridgesetaiassistenabled)
- [`extensionBridge.autoTrackEnabled`](#extensionbridgeautotrackenabled)
- [`extensionBridge.setAutoTrackEnabled`](#extensionbridgesetautotrackenabled)
- [`extensionBridge.onChanged`](#extensionbridgeonchanged)

#### `extensionBridge.status`

```ts
status(): Promise<ExtensionBridgeStatus>;
```

#### `extensionBridge.regenerateToken`

```ts
regenerateToken(): Promise<ExtensionBridgeTokenResult>;
```

#### `extensionBridge.autofillEnabled`

```ts
autofillEnabled(): Promise<ExtensionAutofillSetting>;
```

Read the assisted-autofill opt-in (default OFF).

#### `extensionBridge.setAutofillEnabled`

```ts
setAutofillEnabled(enabled: boolean): Promise<ExtensionAutofillSetting>;
```

Set + persist the assisted-autofill opt-in; echoes the stored value.

#### `extensionBridge.aiAssistEnabled`

```ts
aiAssistEnabled(): Promise<ExtensionAiAssistSetting>;
```

Read the AI-answer-assist opt-in (default OFF).

#### `extensionBridge.setAiAssistEnabled`

```ts
setAiAssistEnabled(enabled: boolean): Promise<ExtensionAiAssistSetting>;
```

Set + persist the AI-answer-assist opt-in; echoes the stored value. A bare
boolean — the billable-AI consent gate. It no longer snapshots a provider:
a draft resolves the active provider from the backend active-provider store
at answer-time (task #16), so nothing more needs capturing here.

#### `extensionBridge.autoTrackEnabled`

```ts
autoTrackEnabled(): Promise<ExtensionAutoTrackSetting>;
```

Read the auto-track opt-in (default OFF).

#### `extensionBridge.setAutoTrackEnabled`

```ts
setAutoTrackEnabled(enabled: boolean): Promise<ExtensionAutoTrackSetting>;
```

Set + persist the auto-track opt-in; echoes the stored value.

#### `extensionBridge.onChanged`

```ts
onChanged(handler: (event: ExtensionBridgeChangedEvent) => void): () => void;
```

Subscribe to a live connection-count transition (0→1 / →0). Returns a
sync unsubscribe handle — mirrors `ApplicationsContract.onChanged`.

### Channels — `extensionBridge`

`EXTENSION_BRIDGE_CHANNELS` in `packages/shared/src/ipc/contracts/extensionBridge.ts`:

| Key                   | Channel                               |
| --------------------- | ------------------------------------- |
| `status`              | `extensionBridge:status`              |
| `regenerateToken`     | `extensionBridge:regenerateToken`     |
| `autofillEnabled`     | `extensionBridge:autofillEnabled`     |
| `setAutofillEnabled`  | `extensionBridge:setAutofillEnabled`  |
| `aiAssistEnabled`     | `extensionBridge:aiAssistEnabled`     |
| `setAiAssistEnabled`  | `extensionBridge:setAiAssistEnabled`  |
| `autoTrackEnabled`    | `extensionBridge:autoTrackEnabled`    |
| `setAutoTrackEnabled` | `extensionBridge:setAutoTrackEnabled` |

`EXTENSION_BRIDGE_CHANNELS` registers 8 of this namespace's 9 methods; the rest have no entry in it.

### Types — `extensionBridge`

Declared in `packages/shared/src/ipc/contracts/extensionBridge.ts`.

```ts
/**
 * Extension-bridge control capability (Feature 2).
 *
 * Read the local WebSocket bridge's status (bound port, whether an extension is
 * currently paired/connected, and the current pairing token) and regenerate the
 * pairing token. The bridge itself is a loopback WS server in
 * `apps/desktop/src-tauri/src/extension_bridge`; this namespace is only the
 * renderer's control surface over it (show the token in Settings, rotate it).
 */

/** Current bridge status. `port` is `null` when the server failed to bind. */
export interface ExtensionBridgeStatus {
  port: number | null;
  /**
   * Whether an authenticated socket is live RIGHT NOW. On its own this is a
   * poor health signal: an MV3 service worker is evicted when idle and drops
   * its socket, so a perfectly healthy pairing reads `false` almost all the
   * time. Pair it with {@link ExtensionBridgeStatus.lastSeenMs} before showing
   * anything to a user.
   */
  connected: boolean;
  /**
   * Unix-ms of the most recent authenticated socket, or `null` if there has
   * never been one. `connected: false` with a recent `lastSeenMs` is the
   * normal idle state, not a fault; `connected: false` with `null` means the
   * extension has never paired.
   */
  lastSeenMs: number | null;
  token: string;
}

/** Result of rotating the pairing token (existing sockets must re-pair). */
export interface ExtensionBridgeTokenResult {
  token: string;
}

/**
 * Assisted-autofill opt-in state. When `enabled`, a `profile.get` from the
 * extension returns the user's contact profile so it can fill matching empty form
 * fields on the current page; when off, the desktop refuses. Default OFF.
 */
export interface ExtensionAutofillSetting {
  enabled: boolean;
}

/**
 * AI-answer-assist opt-in state (extension roadmap PR 9) — a SEPARATE opt-in
 * from {@link ExtensionAutofillSetting}: `answer.assist` is billable provider
 * spend (a materially different consent class from the local/free autofill
 * verbs), so it gets its own desktop-enforced gate, default OFF.
 *
 * A bare boolean flag: no provider/model snapshot. A draft resolves the active
 * provider from the backend-owned active-provider store at answer-time (task
 * #16), so a Settings row reads that store (`aiActiveConfig`) for its
 * "Using: X · Y" label rather than a field echoed back here.
 */
export interface ExtensionAiAssistSetting {
  enabled: boolean;
}

/**
 * Auto-track opt-in state (Task #22, auto-track Layer A) — a SEPARATE opt-in
 * from {@link ExtensionAutofillSetting}/{@link ExtensionAiAssistSetting}. When
 * on, the extension arms a gesture submit-watcher that, on a detected form
 * submit, auto-marks the matched `saved` application `applied` (or nudges you
 * to import an untracked one). Default OFF, desktop-enforced: the desktop also
 * re-checks it before honoring an automated write, so a compromised extension
 * can't auto-mark applied without this consent.
 */
export interface ExtensionAutoTrackSetting {
  enabled: boolean;
}

/**
 * Pushed on a 0→1 or →0 transition in the live paired-connection COUNT (not a
 * per-socket event) — the desktop supports multiple browsers sharing one
 * pairing token, each with its own socket, so this only fires when the last
 * one disconnects or the first one (re)connects, never on an intermediate
 * pairing/close while at least one other socket stays open.
 */
export interface ExtensionBridgeChangedEvent {
  connected: boolean;
}
```

---

## `geocode`

Contract: `GeocodeContract` in `packages/shared/src/ipc/contracts/geocode.ts`

### Methods — `geocode`

- [`geocode.suggest`](#geocodesuggest)

#### `geocode.suggest`

```ts
suggest(query: string): Promise<GeocodeSuggestion[]>;
```

Location autocomplete, filtered to city-level and country-level results
only (`to_city_country` in
`apps/desktop/src-tauri/src/commands/geocoding.rs`) — a street or a venue
is never a job-search location. `display` reads `"City, Country"` for a city
and the bare country name for a country-level match.

### Channels — `geocode`

`GEOCODE_CHANNELS` in `packages/shared/src/ipc/contracts/geocode.ts`:

| Key       | Channel           |
| --------- | ----------------- |
| `suggest` | `geocode:suggest` |

### Types — `geocode`

Declared in `packages/shared/src/ipc/contracts/geocode.ts`.

```ts
export interface GeocodeSuggestion {
  display: string;
  /** WGS84 latitude of the place (for radius search). */
  lat?: number | null;
  /** WGS84 longitude of the place (for radius search). */
  lon?: number | null;
  /** ISO 3166-1 alpha-2 country code (upper-case) — for country-correct filtering (#49). */
  countryCode?: string | null;
}
```

---

## `github`

Contract: `GitHubContract` in `packages/shared/src/ipc/contracts/github.ts`

### Methods — `github`

- [`github.importRepos`](#githubimportrepos)

#### `github.importRepos`

```ts
importRepos(input: string): Promise<GitHubRepo[]>;
```

Fetch a user's public repos. `input` is a bare username or a
`github.com/<user>` URL. Resolves to the repo list (the `{ repos }`
envelope is unwrapped in the client layer); rejects on validation /
rate-limit / not-found errors.

### Channels — `github`

`GITHUB_CHANNELS` in `packages/shared/src/ipc/contracts/github.ts`:

| Key           | Channel               |
| ------------- | --------------------- |
| `importRepos` | `github_import_repos` |

### Types — `github`

Declared in `packages/shared/src/ipc/contracts/github.ts`.

```ts
/**
 * GitHub repos import — fetch a user's public repos for the resume-builder
 * "Import from GitHub" projects step. The backend extracts + validates the
 * username (bare name or `github.com/<user>` URL), drops forks, sorts by stars,
 * and caps to the top 30. Fields are camelCase to match the Rust output struct.
 */

/** A single public GitHub repo offered to the candidate for import. */
export interface GitHubRepo {
  name: string;
  /** Omitted by the backend when absent (serde `skip_serializing_if`). */
  description?: string;
  /** Canonical repo URL — kept verbatim; the AI step never rewrites it. */
  htmlUrl: string;
  language?: string;
  topics: string[];
  /** `stargazers_count` from the GitHub API. */
  stars: number;
  pushedAt?: string;
}
```

---

## `help`

Contract: `HelpContract` in `packages/shared/src/ipc/contracts/help.ts`

### Methods — `help`

- [`help.search`](#helpsearch)

#### `help.search`

```ts
search(req: HelpSearchRequest): Promise<HelpSearchResult>;
```

Rank renderer-supplied help entries against a user question — the
retrieval half of the in-app help chat (ADR-043).

The corpus is NOT duplicated into Rust. The caller sends the ACTIVE
locale's entries with every question and the reply names entry ids and
scores only, never a copy of the text the caller already holds.

Request shape, its per-field caps and their defaults live in
`HelpSearchRequestSchema`; the reply shape — including `mode` and the
per-arm `arms` outcomes a UI must read before calling a ranking semantic —
in `HelpSearchResultSchema`. The ranking itself, the preference that gates
the dense arm, and the server-side re-validation every non-UI caller
depends on are owned by `commands/help.rs`.

### Channels — `help`

`HELP_CHANNELS` in `packages/shared/src/ipc/contracts/help.ts`:

| Key      | Channel       |
| -------- | ------------- |
| `search` | `help:search` |

### Referenced types — `help`

- `packages/shared/src/schemas/index.ts` — `HelpSearchRequest`, `HelpSearchResult`

---

## `insights`

Contract: `InsightsContract` in `packages/shared/src/ipc/contracts/insights.ts`

### Methods — `insights`

- [`insights.outcomes`](#insightsoutcomes)

#### `insights.outcomes`

```ts
outcomes(): Promise<InsightsOutcomesReport>;
```

Outcome of every application the user sent, grouped by board, tailored vs
not, cover letter vs none, target language, month and export template, plus
the volume nudge when it fires and the skill gaps (keywords recurring in rejected or
ghosted ads that the default résumé lacks). The outcome groups never count withdrawn or
saved applications, and count pending ones but keep them out of every rate.
The nudge measures sending volume, so its window counts every application sent
in it, a later-withdrawn one included.

### Channels — `insights`

`INSIGHTS_CHANNELS` in `packages/shared/src/ipc/contracts/insights.ts`:

| Key        | Channel             |
| ---------- | ------------------- |
| `outcomes` | `insights:outcomes` |

### Types — `insights`

Declared in `packages/shared/src/ipc/contracts/insights.ts`.

```ts
/**
 * Outcome insights and the volume nudge: what happened to the applications the
 * user sent, and a gentle signal when they are sending a lot of them untailored.
 *
 * Read-only and derived on every call from the application and generation
 * records (nothing is stored). Every shape here is machine-readable: enums and
 * numbers, no formatted prose, so an agent can reason over it directly.
 */

/** The axis a {@link InsightsOutcomeGroup} slices the applications by. */
export type InsightsDimension =
  'board' | 'tailored' | 'coverLetter' | 'targetLanguage' | 'month' | 'template';

/** How many applications in a group landed in each outcome. */
export interface InsightsOutcomeCounts {
  /** Ever reached screening, interviewing, offer or accepted, whatever the status is now. */
  positiveReply: number;
  /** Closed as rejected without ever reaching one of those stages. */
  rejected: number;
  /** Ghosted, or still `applied` past the no-reply window (`NO_REPLY_AFTER_DAYS` in the Rust `insights` module). */
  noReply: number;
  /** Still `applied` inside that window: too early to call. Never part of a rate. */
  pending: number;
}

/** Fractions in 0..1 over the decided (non-pending) applications of a group. */
export interface InsightsOutcomeRates {
  positiveReply: number;
  rejected: number;
  noReply: number;
}

/**
 * One slice of one dimension. `key` is a stable machine value: the board id,
 * `tailored`/`untailored`, `included`/`none`, a language code, `YYYY-MM` (UTC),
 * or a template id; `unknown` when the value is not recorded (no generation, or
 * no export yet for `template`).
 */
export interface InsightsOutcomeGroup {
  dimension: InsightsDimension;
  key: string;
  counts: InsightsOutcomeCounts;
  /**
   * `null` while the group has fewer decided applications than `MIN_GROUP_SAMPLE`
   * (Rust `insights` module): counts are still reported, but a rate over so few
   * would be noise, never a fact.
   */
  rates: InsightsOutcomeRates | null;
}

/** Which condition of the volume nudge held. */
export type InsightsNudgeTrigger = 'untailored' | 'nearCopyLetters';

/** The volume nudge: counts over the trailing window and the conditions that held. */
export interface InsightsVolumeNudge {
  /** The trailing window the counts cover, in hours. */
  windowHours: number;
  /** Applications that became `applied` inside the window. */
  applications: number;
  /** Of those, how many have no AI generation for their job. */
  untailored: number;
  /**
   * Of those, how many carry a non-empty cover letter, counted over the newest sample
   * the nudge compares (capped at `MAX_NUDGE_LETTERS` in the Rust `insights` module),
   * not necessarily every letter in the window.
   */
  letters: number;
  /**
   * Of those sampled letters, how many are near-copies of another sampled letter. The
   * `nearCopyLetters` trigger is judged over the same capped sample.
   */
  nearCopyLetters: number;
  /** The conditions that held; never empty (the nudge is `null` otherwise). */
  triggers: InsightsNudgeTrigger[];
}

/** A keyword that recurs in the ads of rejected or ghosted applications and is missing from the default résumé. */
export interface InsightsSkillGap {
  /** Readable lowercase keyword, at most `MAX_GAP_KEYWORD_BYTES` bytes (Rust `insights` module). */
  keyword: string;
  /** How many of the compared ads contain it. At least `MIN_GAP_ADS` (Rust `insights` module). */
  count: number;
}

/**
 * Keywords the job ads of the user's rejected or ghosted applications asked for that their
 * default résumé does not mention. Recomputed on every read with the same deterministic
 * keyword coverage as the Jobs-page ATS sub-score (no model call, nothing stored). A pattern
 * across ads, not proof of why any one application was rejected.
 */
export interface InsightsSkillGaps {
  /**
   * Rejected or ghosted applications (including `applied` past the no-reply window) with a
   * stored job description that were compared; `0` when `resumeMissing`.
   */
  sample: number;
  /** There is no default résumé with text, so nothing could be compared. */
  resumeMissing: boolean;
  /**
   * `sample` reached `MIN_GROUP_SAMPLE` (Rust `insights` module). When false, an empty
   * `gaps` means too little data; when true, it means no keyword recurs.
   */
  enoughData: boolean;
  /**
   * Empty while `sample` is below `MIN_GROUP_SAMPLE` (Rust `insights` module). Otherwise at
   * most `MAX_SKILL_GAPS` entries, most frequent first, then keyword ascending.
   */
  gaps: InsightsSkillGap[];
}

/** The whole outcome-insights report. */
export interface InsightsOutcomesReport {
  /** Every group of every dimension that has at least one counted application. */
  groups: InsightsOutcomeGroup[];
  /**
   * Set only when enough applications (`NUDGE_MIN_APPLICATIONS`) became `applied`
   * in the trailing window AND more than half are untailored or more than half of
   * their letters are near-copies of another letter; otherwise `null`. The
   * thresholds are the named constants in the Rust `insights` module.
   */
  nudge: InsightsVolumeNudge | null;
  /** Keywords recurring in rejected or ghosted ads that the default résumé lacks. */
  skillGaps: InsightsSkillGaps;
  /** When the report was computed (ms since epoch). */
  generatedAt: number;
}
```

---

## `jobPreferences`

Contract: `JobPreferencesContract` in `packages/shared/src/ipc/contracts/jobPreferences.ts`

### Methods — `jobPreferences`

- [`jobPreferences.get`](#jobpreferencesget)
- [`jobPreferences.set`](#jobpreferencesset)
- [`jobPreferences.setSalaryExpectation`](#jobpreferencessetsalaryexpectation)
- [`jobPreferences.setExtraAgencyCompanies`](#jobpreferencessetextraagencycompanies)
- [`jobPreferences.setSemanticScoring`](#jobpreferencessetsemanticscoring)

#### `jobPreferences.get`

```ts
get(): Promise<JobPreferences>;
```

#### `jobPreferences.set`

```ts
set(prefs: JobPreferences): Promise<void>;
```

Writes the preference row with MERGE semantics: a key the body OMITS keeps
its stored value, a key sent as explicit `null` CLEARS that column. Since
`JSON.stringify` drops `undefined` keys on the way to the command, an
`undefined` field reads as "leave it alone" — a caller clearing a field
MUST send `null` (hence the nullish fields on `JobPreferencesSchema`).
A field whose meaning depends on another (`countryCode` describes
`location`) is cleared together with it.

#### `jobPreferences.setSalaryExpectation`

```ts
setSalaryExpectation(salaryExpectation: string | undefined): Promise<void>;
```

Single-column salary-expectation write (review fix, PR #695) — unlike
`set()`, this addresses exactly one column, so it can never carry a stale
copy of another. `set()` merges (above), so `set({ ...maybeStaleOrUndefined,
salaryExpectation })` no longer NULLs the fields it omits — but a spread of
a STALE cache still overwrites every field it does carry with the stale
value. Callers that only have the salary value on hand (not a freshly-read
copy of the other fields) MUST therefore still use this.

#### `jobPreferences.setExtraAgencyCompanies`

```ts
setExtraAgencyCompanies(companies: string[] | undefined): Promise<void>;
```

Single-column extra-agency-companies write (ADR-029 §i) — like
`setSalaryExpectation`, this NEVER touches the other columns, so an
agency-list edit can't overwrite the user's saved location/techStack/
countryCode/salaryExpectation with a stale spread (PR #695 pattern).
`undefined`/empty clears the list.

#### `jobPreferences.setSemanticScoring`

```ts
setSemanticScoring(enabled: boolean): Promise<void>;
```

Single-column mirror of the renderer's `semanticScoring` preference
(ADR-020 addendum). The setting itself lives in the webview's
`localStorage`, which no Rust code can read — the headless Autopilot
scheduler needs this copy to decide whether to run its semantic re-rank.
Write-only from the renderer's perspective (the preference store stays the
source of truth); like the two setters above it NEVER touches another
column.

### Channels — `jobPreferences`

`JOB_PREFERENCES_CHANNELS` in `packages/shared/src/ipc/contracts/jobPreferences.ts`:

| Key                       | Channel                                  |
| ------------------------- | ---------------------------------------- |
| `get`                     | `jobPreferences:get`                     |
| `set`                     | `jobPreferences:set`                     |
| `setSalaryExpectation`    | `jobPreferences:setSalaryExpectation`    |
| `setExtraAgencyCompanies` | `jobPreferences:setExtraAgencyCompanies` |
| `setSemanticScoring`      | `jobPreferences:setSemanticScoring`      |

### Referenced types — `jobPreferences`

- `packages/shared/src/schemas/index.ts` — `JobPreferences`

---

## `jobs`

Contract: `JobsContract` in `packages/shared/src/ipc/contracts/jobs.ts`

### Methods — `jobs`

- [`jobs.list`](#jobslist)
- [`jobs.get`](#jobsget)
- [`jobs.cancel`](#jobscancel)
- [`jobs.retry`](#jobsretry)
- [`jobs.onEvent`](#jobsonevent)

#### `jobs.list`

```ts
list(): Promise<JobRecord[]>;
```

#### `jobs.get`

```ts
get(jobId: string): Promise<JobRecord | null>;
```

#### `jobs.cancel`

```ts
cancel(jobId: string): Promise<void>;
```

#### `jobs.retry`

```ts
retry(jobId: string): Promise<void>;
```

#### `jobs.onEvent`

```ts
onEvent(handler: (event: JobEvent) => void): () => void;
```

### Channels — `jobs`

`JOBS_CHANNELS` in `packages/shared/src/ipc/contracts/jobs.ts`:

| Key      | Channel       |
| -------- | ------------- |
| `list`   | `jobs:list`   |
| `get`    | `jobs:get`    |
| `cancel` | `jobs:cancel` |
| `retry`  | `jobs:retry`  |

`JOBS_CHANNELS` registers 4 of this namespace's 5 methods; the rest have no entry in it.

### Referenced types — `jobs`

- `packages/shared/src/types/index.ts` — `JobEvent`, `JobRecord`

---

## `linkedin`

Contract: `LinkedinContract` in `packages/shared/src/ipc/contracts/linkedin.ts`

### Methods — `linkedin`

- [`linkedin.connect`](#linkedinconnect)
- [`linkedin.finishLogin`](#linkedinfinishlogin)
- [`linkedin.disconnect`](#linkedindisconnect)
- [`linkedin.getStatus`](#linkedingetstatus)
- [`linkedin.importProfileFromUrl`](#linkedinimportprofilefromurl)
- [`linkedin.importCookies`](#linkedinimportcookies)

#### `linkedin.connect`

```ts
connect(): Promise<BoardConnectResult>;
```

Connect to LinkedIn by opening a plain browser window for manual sign-in (Google sign-in works).

#### `linkedin.finishLogin`

```ts
finishLogin(): Promise<{ success: boolean }>;
```

"I'm done signing in": closes the open LinkedIn sign-in window and checks the session.

#### `linkedin.disconnect`

```ts
disconnect(): Promise<void>;
```

Disconnect and clear LinkedIn session.

#### `linkedin.getStatus`

```ts
getStatus(): Promise<BoardStatus>;
```

Get current LinkedIn session status, including whether the sign-in window is open.

#### `linkedin.importProfileFromUrl`

```ts
importProfileFromUrl(
    url: string
  ): Promise<{ text: string; name?: string; platform: string } | { error: string }>;
```

Fetch a LinkedIn profile URL and return extracted resume text.

#### `linkedin.importCookies`

```ts
importCookies(): Promise<CookieImportResult>;
```

Import an existing LinkedIn session from the installed browser's cookie store.

### Channels — `linkedin`

`LINKEDIN_CHANNELS` in `packages/shared/src/ipc/contracts/linkedin.ts`:

| Key                    | Channel                         |
| ---------------------- | ------------------------------- |
| `connect`              | `linkedin:connect`              |
| `finishLogin`          | `linkedin:finishLogin`          |
| `disconnect`           | `linkedin:disconnect`           |
| `getStatus`            | `linkedin:getStatus`            |
| `importProfileFromUrl` | `linkedin:importProfileFromUrl` |
| `importCookies`        | `linkedin:importCookies`        |

### Referenced types — `linkedin`

- `packages/shared/src/ipc/contracts/boards.ts` — `BoardConnectResult`, `BoardStatus`, `CookieImportResult`

---

## `match`

Contract: `MatchContract` in `packages/shared/src/ipc/contracts/match.ts`

### Methods — `match`

- [`match.resume`](#matchresume)
- [`match.text`](#matchtext)
- [`match.trimSuggestions`](#matchtrimsuggestions)
- [`match.bestFit`](#matchbestfit)
- [`match.getPick`](#matchgetpick)
- [`match.setPick`](#matchsetpick)
- [`match.clearPick`](#matchclearpick)

#### `match.resume`

```ts
resume(req: MatchResumeRequest): Promise<MatchScore>;
```

Score one résumé against one job. The single scoring path: the jobs list
asks for a score per row as that row renders, rather than running one pass
over everything (the one-shot `match_resume_batch` command was removed —
it had no consumers).

Keyword-only by default. Semantic (embedding) scoring is opt-in per
request via `semanticScoringEnabled`; omitting it means keyword-only, not
"provider decides".

#### `match.text`

```ts
text(req: MatchTextRequest): Promise<MatchScore>;
```

Score one résumé against arbitrary job-ad TEXT — for a caller with a
`jobDesc: string` in hand but no `PostingsCache` id (e.g. the Score tab in
`JobAdView`, whose `TailorFlow` parent receives an `Application` /
`AutopilotFoundJob`, neither of which carries one). Routes through the
SAME shared kernel `resume()` does, over the SAME pre-processed text (the
Rust command strips markdown before scoring, exactly as `resume()` does
for a cached posting) — not a second scorer. `semanticScoringEnabled`
mirrors `resume()`'s field of the same name (an omitted flag defaults to
keyword-only, matching the app-wide `semanticScoring` preference), so
`scoreSource` can be `'combined'` here too once the caller opts in. One
axis still legitimately diverges from `resume()`: this call never has a
title or requirements to compose in, only the description `JobAdView`
holds. Content-addressed on the pre-processed job text (plus the semantic
flag), so repeated opens of the same posting under the same preference
reuse that cached score.

#### `match.trimSuggestions`

```ts
trimSuggestions(req: ResumeTrimSuggestionsRequest): Promise<TrimSuggestions>;
```

#### `match.bestFit`

```ts
bestFit(req: MatchBestFitRequest): Promise<ResumeBestFit>;
```

Resolve which base résumé stands for one cached posting: score it against
every base résumé through the same kernel (and `match_scores` cache) as
`MatchContract.resume`, so a repeat call is free. A valid sticky pick
for `jobUrl` wins; otherwise the highest score, ties to the default résumé,
then the oldest. Rejects when the posting is no longer cached or the library
is empty. Keyword-only unless `semanticScoringEnabled` is true.

#### `match.getPick`

```ts
getPick(jobUrl: string): Promise<string | null>;
```

The sticky résumé pick for a job, or `null` when there is none — or when the
stored pick no longer names a base résumé (unmarked or deleted), which falls
back to best fit. `jobUrl` is canonicalised, so tracking-param variants share
one pick.

#### `match.setPick`

```ts
setPick(req: JobResumePickSetRequest): Promise<void>;
```

Stick a base résumé for a job (replacing any earlier pick). Rejects when
`resumeId` is not a base résumé or `jobUrl` is blank.

#### `match.clearPick`

```ts
clearPick(jobUrl: string): Promise<void>;
```

Forget the sticky pick for a job, returning it to best fit. A missing pick is not an error.

### Channels — `match`

`MATCH_CHANNELS` in `packages/shared/src/ipc/contracts/match.ts`:

| Key               | Channel                 |
| ----------------- | ----------------------- |
| `resume`          | `match:resume`          |
| `text`            | `match:text`            |
| `trimSuggestions` | `match:trimSuggestions` |
| `bestFit`         | `match:bestFit`         |
| `getPick`         | `match:getPick`         |
| `setPick`         | `match:setPick`         |
| `clearPick`       | `match:clearPick`       |

### Referenced types — `match`

- `packages/shared/src/schemas/index.ts` — `JobResumePickSetRequest`, `MatchBestFitRequest`, `MatchResumeRequest`, `MatchTextRequest`, `ResumeTrimSuggestionsRequest`
- `packages/shared/src/types/index.ts` — `MatchScore`, `ResumeBestFit`, `TrimSuggestions`

---

## `menu`

Contract: `MenuContract` in `packages/shared/src/ipc/contracts/menu.ts`

### Methods — `menu`

- [`menu.onNavigate`](#menuonnavigate)
- [`menu.onAction`](#menuonaction)
- [`menu.takePending`](#menutakepending)

#### `menu.onNavigate`

```ts
onNavigate(handler: (event: MenuNavigateEvent) => void): () => void;
```

Fired by the native menu (and other shell chrome) to deep-link into a
route. `section` carries a settings sub-section when `route` is the
settings page (e.g. `{ route: '/settings', section: 'ai' }`); `null`
otherwise.

#### `menu.onAction`

```ts
onAction(handler: (event: MenuActionEvent) => void): () => void;
```

Fired by the native menu for app-level actions that aren't routes:
trigger an update check or open the keyboard-shortcuts cheat-sheet.

#### `menu.takePending`

```ts
takePending(): Promise<PendingMenuIntent | null>;
```

Atomically take + clear the menu intent buffered by the shell while the
window was hidden/minimized (close-to-tray). The shell's `emit` is
fire-and-forget, so a `menu:navigate`/`menu:action` fired right after the
window is un-hidden lands before the resumed webview re-attaches its
listeners and is lost; the renderer pulls the buffered intent once its JS
loop is live (on mount and on window focus/visibility-restore). Returns
`null` when nothing is buffered.

### Channels — `menu`

`menu` has no `*_CHANNELS` constant and is absent from `IPC_CHANNELS`.

### Types — `menu`

Declared in `packages/shared/src/ipc/contracts/menu.ts`.

```ts
/** A menu intent buffered shell-side and pulled by the renderer. Discriminated
 *  by the same event name the shell would otherwise `emit`. */
export type PendingMenuIntent =
  | { event: 'menu:navigate'; payload: MenuNavigateEvent }
  | { event: 'menu:action'; payload: MenuActionEvent };

export interface MenuNavigateEvent {
  /**
   * Either a real in-app route (`/settings`, `/jobs`, …) or one of the three
   * symbolic deep-link destinations below — the renderer resolves those
   * against live app data instead of navigating to them literally.
   */
  route: string | 'generate-for-job' | 'open-job' | 'prep-for-job';
  section: string | null;
  /** Optional in-page focus signal carried alongside the route. The native menu
   *  and tray omit it; the `ajh://settings/extension` deep link sets it to
   *  `'extension-token'` so the Accounts → Browser-extension section focuses the
   *  pairing token. Optional so omitting consumers (the native menu) still
   *  type-check. */
  focus?: 'extension-token';
  /**
   * Canonical job URL (`applications::normalize_job_url`), present only when
   * `route` is `'generate-for-job'`, `'open-job'`, or `'prep-for-job'` — the
   * three deep links the paired extension opens (`ajh://generate?url=…` /
   * `ajh://open?url=…` / `ajh://prep?url=…`). Omitted for every other `route`
   * value. How each destination resolves this URL against the live
   * Applications list is owned by `resolveJobDeepLinkTarget`
   * (`apps/desktop/src/renderer/hooks/use-menu-navigation.ts`).
   */
  url?: string;
}

export interface MenuActionEvent {
  action: 'check-updates' | 'shortcuts';
}
```

---

## `nearbyCompanies`

Nearby-companies namespace: discovery by geography over OpenStreetMap's
Overpass service. No company entity is stored.

Contract: `NearbyCompaniesContract` in `packages/shared/src/ipc/contracts/nearbyCompanies.ts`

### Methods — `nearbyCompanies`

- [`nearbyCompanies.search`](#nearbycompaniessearch)

#### `nearbyCompanies.search`

```ts
search(req: NearbyCompaniesSearchRequest): Promise<NearbyCompaniesSearchResult>;
```

Find named organisations around a centre point (`nearby_companies_search`
in `apps/desktop/src-tauri/src/commands/nearby_companies.rs`), nearest
first, at most 200. Sends the rounded coordinates and radius to Overpass.
When Overpass is busy, times out or is unreachable, falls back to the
Photon geocoder (`photon.komoot.io`) and sets `limited`: those results
carry no website, email or phone and are capped at 50. Rejects with
`RateLimited` ("OpenStreetMap service is busy…") only when the fallback
fails too.

### Channels — `nearbyCompanies`

`NEARBY_COMPANIES_CHANNELS` in `packages/shared/src/ipc/contracts/nearbyCompanies.ts`:

| Key      | Channel                   |
| -------- | ------------------------- |
| `search` | `nearby_companies:search` |

### Types — `nearbyCompanies`

Declared in `packages/shared/src/ipc/contracts/nearbyCompanies.ts`.

```ts
/** Industry buckets the nearby-companies search accepts; each maps to a set of OpenStreetMap tags in Rust. */
export type NearbyCompanyCategory =
  | 'software'
  | 'engineering'
  | 'finance'
  | 'consulting'
  | 'manufacturing'
  | 'healthcare'
  | 'logistics'
  | 'any';

/** One organisation found on OpenStreetMap within the searched radius. Transient, never stored. */
export interface NearbyCompany {
  name: string;
  /** The matched OpenStreetMap tag as `key=value` (e.g. `office=it`). */
  category: string;
  lat: number;
  lon: number;
  /** Great-circle distance from the search centre, in km. */
  distanceKm: number;
  address?: string;
  /** OSM `addr:postcode`; omitted when absent. */
  postcode?: string;
  /** OSM `addr:city`; omitted when absent. */
  city?: string;
  /** Only ever an `http(s)://` URL. */
  website?: string;
  /** Contact email from the OSM `email` / `contact:email` tag (first of a `;` list); omitted when absent or malformed. */
  email?: string;
  /** Phone from the OSM `phone` / `contact:phone` tag (first of a `;` list); omitted when absent. */
  phone?: string;
  /** Link to the object's OpenStreetMap page. */
  osmUrl: string;
}

/** Result of {@link NearbyCompaniesContract.search}. */
export interface NearbyCompaniesSearchResult {
  companies: NearbyCompany[];
  /**
   * True when the reduced Photon fallback served the results: no website, email or phone, and at most 50 rows.
   */
  limited: boolean;
}

/** Arguments of {@link NearbyCompaniesContract.search}. */
export interface NearbyCompaniesSearchRequest {
  lat: number;
  lon: number;
  /** Clamped to 1-50 by the backend. */
  radiusKm: number;
  category: NearbyCompanyCategory;
}
```

---

## `notifications`

Notification Center capability (Phase 2). The read/mutate seam over the
persisted Rust `NotificationStore`. Every mutator resolves once the store has
persisted; the renderer keeps its inbox live via `onChanged`. `clicked` is the
unified OS-banner / tray click target (focuses the window + opens the inbox via
`onOpenInbox`).

Contract: `NotificationsContract` in `packages/shared/src/ipc/contracts/notifications.ts`

### Methods — `notifications`

- [`notifications.list`](#notificationslist)
- [`notifications.markRead`](#notificationsmarkread)
- [`notifications.markAllRead`](#notificationsmarkallread)
- [`notifications.remove`](#notificationsremove)
- [`notifications.clearAll`](#notificationsclearall)
- [`notifications.clicked`](#notificationsclicked)
- [`notifications.onChanged`](#notificationsonchanged)
- [`notifications.onOpenInbox`](#notificationsonopeninbox)
- [`notifications.onToast`](#notificationsontoast)

#### `notifications.list`

```ts
list(): Promise<AppNotification[]>;
```

#### `notifications.markRead`

```ts
markRead(id: string): Promise<void>;
```

Mark one notification read by id — no "mark unread" path exists, so this cannot be undone.

#### `notifications.markAllRead`

```ts
markAllRead(): Promise<void>;
```

Mark every notification in the inbox read — no "mark unread" path exists, so this cannot be undone.

#### `notifications.remove`

```ts
remove(id: string): Promise<void>;
```

Permanently delete one notification from the inbox by id.

#### `notifications.clearAll`

```ts
clearAll(): Promise<void>;
```

Permanently delete every notification in the inbox — no selector, no undo.

#### `notifications.clicked`

```ts
clicked(): Promise<void>;
```

Invokes `notifications_clicked` — focuses the window and opens the inbox.

#### `notifications.onChanged`

```ts
onChanged(handler: () => void): () => void;
```

Subscribe to list changes (push / read / remove / clear). Sync unsubscribe.

#### `notifications.onOpenInbox`

```ts
onOpenInbox(handler: (payload: NotificationOpen) => void): () => void;
```

Subscribe to the "open inbox" signal. Emitted by a tray click (no `route`)
and by an OS-banner click, which carries the clicked notification's own
`route` so the renderer can navigate straight to it rather than only
opening the inbox. Sync unsubscribe.

#### `notifications.onToast`

```ts
onToast(handler: (toast: NotificationToast) => void): () => void;
```

Subscribe to in-app toasts: a notification was just pushed while the window
was focused, so the renderer shows a transient toast (with a "View" that
follows the carried `route`) instead of relying on the OS banner. Sync
unsubscribe. See the Rust `notifications:toast` emit in `push_and_notify`.

### Channels — `notifications`

`NOTIFICATIONS_CHANNELS` in `packages/shared/src/ipc/contracts/notifications.ts` is declared and empty — no channel name is registered here. Read the constant's own doc comment for where the names come from.

### Referenced types — `notifications`

- `packages/shared/src/types/index.ts` — `AppNotification`, `NotificationOpen`, `NotificationToast`

---

## `portablePrefs`

Contract: `PortablePrefsContract` in `packages/shared/src/ipc/contracts/portablePrefs.ts`

### Methods — `portablePrefs`

- [`portablePrefs.get`](#portableprefsget)
- [`portablePrefs.set`](#portableprefsset)
- [`portablePrefs.migrate`](#portableprefsmigrate)

#### `portablePrefs.get`

```ts
get(): Promise<PortablePrefsSnapshot>;
```

#### `portablePrefs.set`

```ts
set(values: Record<string, unknown>): Promise<{ success: true }>;
```

Record the user's changes. Rejects the whole call when a key is outside the
allowlist or a value is null or too large; a value equal to the stored one
is not a change.

#### `portablePrefs.migrate`

```ts
migrate(values: Record<string, unknown>): Promise<PortablePrefsSnapshot>;
```

One-time import of the renderer's existing values. Fills only keys the
backend does not hold (a value received by sync is never overwritten) and
does nothing once it has run. Returns the resulting snapshot.

### Channels — `portablePrefs`

`PORTABLE_PREFS_CHANNELS` in `packages/shared/src/ipc/contracts/portablePrefs.ts`:

| Key       | Channel                  |
| --------- | ------------------------ |
| `get`     | `portable_prefs_get`     |
| `set`     | `portable_prefs_set`     |
| `migrate` | `portable_prefs_migrate` |

### Types — `portablePrefs`

Declared in `packages/shared/src/ipc/contracts/portablePrefs.ts`.

```ts
/**
 * The settings that follow the user to another device through the optional
 * self-hosted sync (#1433). Backend-owned: the shell keeps an allowlist of keys
 * (performance, local model limits, launch-at-login, close-to-tray, consent
 * toggles and every secret are NOT on it) and merges two devices per key, last
 * writer wins. Values are opaque JSON; the renderer validates them on read.
 */

/** Every stored key with its current value. */
export interface PortablePrefsSnapshot {
  values: Record<string, unknown>;
  /** The one-time copy from the renderer's own storage already ran. */
  migrated: boolean;
}
```

---

## `privacy`

Contract: `PrivacyContract` in `packages/shared/src/ipc/contracts/privacy.ts`

### Methods — `privacy`

- [`privacy.signOutAll`](#privacysignoutall)
- [`privacy.clearInteractions`](#privacyclearinteractions)
- [`privacy.resetApp`](#privacyresetapp)
- [`privacy.getCrashReporting`](#privacygetcrashreporting)
- [`privacy.setCrashReporting`](#privacysetcrashreporting)

#### `privacy.signOutAll`

```ts
signOutAll(): Promise<void>;
```

Sign out all connected accounts by wiping Chromium profiles.

#### `privacy.clearInteractions`

```ts
clearInteractions(): Promise<void>;
```

Clear all saved job interaction history (applied, viewed, bookmarked).

#### `privacy.resetApp`

```ts
resetApp(): Promise<PrivacyResetResult>;
```

Factory reset: sign out all boards, clear all cached data. Frontend resets preferences separately.

#### `privacy.getCrashReporting`

```ts
getCrashReporting(): Promise<CrashReportingSettings>;
```

Current crash-reporting consent state.

#### `privacy.setCrashReporting`

```ts
setCrashReporting(settings: CrashReportingSettings): Promise<CrashReportingSettings>;
```

Persist crash-reporting consent.

Turning it OFF unbinds the client immediately, so no further error or
breadcrumb events are captured in this session. The native-crash supervisor
is a separate process forked at launch and cannot be recalled mid-session,
so a hard crash before the next restart could still be reported — the UI
says so rather than implying a clean instant stop.

### Channels — `privacy`

`PRIVACY_CHANNELS` in `packages/shared/src/ipc/contracts/privacy.ts`:

| Key                 | Channel                     |
| ------------------- | --------------------------- |
| `signOutAll`        | `privacy:signOutAll`        |
| `clearInteractions` | `privacy:clearInteractions` |
| `resetApp`          | `privacy:resetApp`          |
| `getCrashReporting` | `privacy:getCrashReporting` |
| `setCrashReporting` | `privacy:setCrashReporting` |

### Types — `privacy`

Declared in `packages/shared/src/ipc/contracts/privacy.ts`.

```ts
/**
 * Outcome of a factory reset. The Rust `privacy_reset_app` command wipes every
 * persistent store and then removes the on-disk Chromium board-login profiles.
 * A store that fails to clear is reported in `failedStores`; the profile removal is best-effort (a browser may
 * still hold a file lock, common on Windows), so a partial reset is reported
 * honestly instead of over-claiming a clean wipe.
 *
 * - `{ success: true }` — full reset (stores wiped + browser state removed).
 * - `{ success: false, error, browserStateRetained: true }` — partial reset:
 *   stores were wiped but board-login sessions remain on disk.
 * - `{ success: false, error, failedStores }` — one or more stores failed to
 *   clear (every other store was still reset); `failedStores` lists their labels.
 */
export interface PrivacyResetResult {
  success: boolean;
  error?: string;
  browserStateRetained?: boolean;
  /** Labels of the stores that could not be cleared; absent when all cleared. */
  failedStores?: string[];
}

/**
 * Crash-reporting consent. Rust-owned rather than a renderer preference: the
 * Sentry client is constructed before `tauri::Builder` runs (the minidump
 * supervisor forks at startup), so there is no WebView — and therefore no
 * `localStorage` — to read at the moment the decision is needed.
 *
 * `enabled` is the user's choice and defaults to **true**. `consentShown`
 * records whether the setup wizard has actually put that choice in front of
 * them; nothing is transmitted until it has, so a default nobody saw never
 * silently reports. Transmission requires BOTH flags (`Settings::transmits`).
 *
 * These two are the whole surface — see ADR-0020. There is no analytics
 * toggle and no retention setting because there is no behavioural analytics to
 * switch off, and retention belongs to the processor, not to the app.
 */
export interface CrashReportingSettings {
  enabled: boolean;
  consentShown: boolean;
}
```

---

## `referrals`

Contract: `ReferralsContract` in `packages/shared/src/ipc/contracts/referrals.ts`

### Methods — `referrals`

- [`referrals.list`](#referralslist)
- [`referrals.upsert`](#referralsupsert)
- [`referrals.remove`](#referralsremove)

#### `referrals.list`

```ts
list(jobUrl?: string): Promise<ReferralContact[]>;
```

All referral contacts, optionally filtered to one job's `jobUrl`.

#### `referrals.upsert`

```ts
upsert(req: ReferralUpsertRequest): Promise<ReferralContact>;
```

Create or update a contact, resolving to the stored record (an omitted `purpose` keeps the stored one on update, `referral` on insert).

#### `referrals.remove`

```ts
remove(id: string): Promise<void>;
```

Permanently delete one referral contact by id — the drafts on it go with it.

### Channels — `referrals`

`REFERRALS_CHANNELS` in `packages/shared/src/ipc/contracts/referrals.ts`:

| Key      | Channel            |
| -------- | ------------------ |
| `list`   | `referrals:list`   |
| `upsert` | `referrals:upsert` |
| `remove` | `referrals:remove` |

### Types — `referrals`

Declared in `packages/shared/src/ipc/contracts/referrals.ts`.

```ts
/** The channel the user plans to reach the referral contact through. */
export type ReferralChannel = 'email' | 'linkedin_message' | 'connection_note';

/** Where a referral ask stands in the user's manual outreach flow. */
export type ReferralStatus = 'draft' | 'sent' | 'replied';

/**
 * What a stored row is for. `referral` is the referral helper; the other four
 * are Outreach drafts (cold intro to a recruiter / hiring manager, follow-up
 * after applying, thank-you after an interview). `cold_intro` is an email to a
 * company contact with no job posting: the row has an empty `jobUrl` and is
 * listed by company, never by job.
 */
export type ReferralPurpose =
  'referral' | 'recruiter' | 'hiring_manager' | 'follow_up' | 'thank_you' | 'cold_intro';

/**
 * A locally-stored "referral contact": a person the user wants to ask for a
 * referral at a target company. Every detail is entered MANUALLY by the user —
 * there is no LinkedIn scraping or profile fetch. `linkedinUrl` is just an
 * optional free-text field the user pastes in.
 */
export interface ReferralContact {
  id: string;
  /** The job this referral targets — links the contact to an autopilot found job. */
  jobUrl: string;
  companyName: string;
  personName: string;
  /** The person's role/title, if the user noted it. */
  personRole?: string;
  /** Manual free text — never fetched or scraped. */
  linkedinUrl?: string;
  /** A drafted referral email, if any. */
  emailDraft?: string;
  /** A drafted LinkedIn message, if any. */
  messageDraft?: string;
  /** A drafted connection-request note, if any. */
  inviteNoteDraft?: string;
  channel: ReferralChannel;
  status: ReferralStatus;
  /** Free-form notes about the contact. */
  notes?: string;
  /** Rows saved before purposes existed read back as `referral`. */
  purpose: ReferralPurpose;
  /** Cold-intro recipient email (third-party PII); `''` when unset. */
  recipientEmail: string;
  createdAt: number;
  updatedAt: number;
}

/**
 * Create or update a referral contact in one call. An absent `id` inserts a
 * fresh row (the store assigns the id, `createdAt`, and `updatedAt`); a present
 * `id` overwrites that row and bumps `updatedAt`.
 */
export interface ReferralUpsertRequest {
  /** Absent → insert; present → overwrite the row with this id. */
  id?: string;
  jobUrl?: string;
  companyName?: string;
  personName?: string;
  personRole?: string;
  /** Manual free text — never fetched or scraped. */
  linkedinUrl?: string;
  emailDraft?: string;
  messageDraft?: string;
  inviteNoteDraft?: string;
  channel?: ReferralChannel;
  status?: ReferralStatus;
  notes?: string;
  /** Omitted: an update keeps the stored purpose, a new row is stored as `referral`. */
  purpose?: ReferralPurpose;
  /** The cold-intro recipient's email; omitted or empty keeps the stored value (it cannot be cleared). */
  recipientEmail?: string;
}
```

---

## `resume`

Contract: `ResumeContract` in `packages/shared/src/ipc/contracts/resume.ts`

### Methods — `resume`

- [`resume.extractText`](#resumeextracttext)
- [`resume.validateContent`](#resumevalidatecontent)

#### `resume.extractText`

```ts
extractText(req: { name: string; bytes: Uint8Array }): Promise<{ text: string }>;
```

Extract plain text from an uploaded resume/job-ad file (pdf, docx, txt, md).

#### `resume.validateContent`

```ts
validateContent(req: ResumeValidateContentRequest): Promise<ContentReportPayload>;
```

Deterministic content-quality checks (factual accuracy, ATS structure,
AI-voice tells) on an already-generated résumé/letter against its source
résumé and the job ad. Pure and fast — no AI call, safe to call on every
save. See `validate::content::validate_content` (Rust, L1).

`req.docKind` must be exactly `'resume'` or `'coverLetter'` — the Zod
`z.enum` here is renderer-side only; the Rust command rejects any other
value with a Validation error rather than guessing which ruleset to run.

### Channels — `resume`

`RESUME_CHANNELS` in `packages/shared/src/ipc/contracts/resume.ts`:

| Key               | Channel                  |
| ----------------- | ------------------------ |
| `extractText`     | `resume:extractText`     |
| `validateContent` | `resume:validateContent` |

### Types — `resume`

Declared in `packages/shared/src/ipc/contracts/resume.ts`.

```ts
/**
 * Wire shape of Rust's `validate::content::ContentReport` — `ContentReport`
 * derives `Serialize` only (its `code` is a `&'static str`), so this is a hand
 * mirror rather than a generated type. `code` is the stable i18n key from
 * `CONTENT_ISSUE_CODES`; `section`/`evidence` serialize as `null`, not omitted
 * (no `skip_serializing_if` on those fields Rust-side).
 */
export interface ContentReportPayload {
  ok: boolean;
  issues: {
    severity: 'critical' | 'warning';
    code: string;
    section: string | null;
    message: string;
    evidence: string | null;
  }[];
  metrics: {
    keywordCoverage: number | null;
    /**
     * How many of the posting's top requirements the document evidences, or
     * `null` when nothing was measured — an uncomparable posting, an empty
     * requirements list, or a cover letter (which never runs the alignment
     * pass). Render the absent value as "—"; a `0` here would claim a
     * measurement that was never taken.
     *
     * Only meaningful next to `topRequirementsMeasured`: a bare "2" reads the
     * same for 2-of-2 and 2-of-10.
     */
    topRequirementHits: number | null;
    /**
     * The denominator for `topRequirementHits`: how many of the posting's top
     * requirements could be measured at all. `null` exactly when
     * `topRequirementHits` is — Rust produces the pair from one `Option` — so
     * one null check covers both. Lower than the requirements list whenever a
     * requirement has no extractable keywords ("Team player!"), and `0` when
     * none of them had any (the analysis produced requirements this kernel
     * cannot check — distinct from "no requirements", which is `null`).
     *
     * Optional in this mirror ONLY so that payload literals written before the
     * field existed keep type-checking; Rust always serializes it
     * (present-and-null, no `skip_serializing_if`). Read it as
     * `metrics.topRequirementsMeasured ?? null` and treat `undefined` as "not
     * measured".
     */
    topRequirementsMeasured?: number | null;
    duplicateRatio: number;
    rolesSource: number;
    rolesOutput: number;
  };
  /**
   * Experience bullets of a generated résumé that state no number, in document
   * order and capped by Rust (per role and in total). Always empty for a cover
   * letter. `company`/`title` are best-effort from the role header (`null` when
   * unknown). Optional in this mirror ONLY so older payload literals and reports
   * persisted before the field existed keep type-checking; Rust always
   * serializes it. Read it as `missingMetrics ?? []`.
   */
  missingMetrics?: MissingMetric[];
}

/** One bullet with no number, plus the role it sits under (`validate::content::MissingMetric`). */
export interface MissingMetric {
  company: string | null;
  title: string | null;
  /** The role entry's header line, as written. */
  roleLine: string;
  bullet: string;
}
```

### Referenced types — `resume`

- `packages/shared/src/schemas/index.ts` — `ResumeValidateContentRequest`

---

## `resumePipeline`

The staged résumé pipeline — one fixed stage sequence; there is no depth choice.

`run` starts the background run and returns its ids immediately; stage
progress streams as `pipeline:stage` events (subscribe via `ResumePipelineContract.onStage`).

**How a run ends — the only two signals that are load-bearing.**

1. **`get(runId).status` is the authority.** The run row is written before
   the first stage and rewritten once at the end, so its terminal
   `completed`/`needsReview`/`failed`/`cancelled` is the fact everything else
   describes. Poll or re-`get` on a stage event; do not derive the outcome.
2. **A run that fails before its first stage still gets a row.** A résumé or
   posting that cannot be resolved, or no configured provider, is recorded as
   a `failed` row carrying `errorKind` and `errorMessage`, so `get(runId)`
   reads it. The one exception is a refused admission (rate limit or full
   queue): that writes no run row — `get(runId)` is `null` — and shows only
   as the umbrella job's `job.failed` (the job row carries the same kind). A request that can never run — no résumé, no
   posting, no document to write — is refused by `run` itself, before any id
   exists.

**Stage events are progress, not completion.** There is no guaranteed final
`finish`/`error` event: the cancel + deadline check runs in the stage hook's
`before`, ahead of that stage's `start` emit, so a run stopped at a stage
boundary emits NOTHING for the stage it stopped at — the last event the
renderer saw is the PREVIOUS stage's `finish`, which is indistinguishable
from "the next stage is still running". Use them to drive the progress
display only.

**Why the draft stream is not the completion signal either.** The draft stage
streams under the run's own umbrella `jobId` so the user watches the résumé
appear, which means the shared stream machinery marks that job completed the
moment the draft finishes — while validation and up to two repair rounds are
still to come. That stream is DISPLAY-ONLY. A renderer that treats
`awaitAiStream` resolving as "the run is done" will show an unvalidated,
unrepaired draft as final.

Contract: `ResumePipelineContract` in `packages/shared/src/ipc/contracts/resumePipeline.ts`

### Methods — `resumePipeline`

- [`resumePipeline.run`](#resumepipelinerun)
- [`resumePipeline.get`](#resumepipelineget)
- [`resumePipeline.listForJob`](#resumepipelinelistforjob)
- [`resumePipeline.regenerateSection`](#resumepipelineregeneratesection)
- [`resumePipeline.resolveFabrication`](#resumepipelineresolvefabrication)
- [`resumePipeline.onStage`](#resumepipelineonstage)

#### `resumePipeline.run`

```ts
run(req: ResumePipelineRunRequest): Promise<PipelineRunStarted>;
```

Start one staged run. Resolves as soon as the run is admitted (the
concurrency wait happens inside the run, so a queued run still returns its
ids immediately).

#### `resumePipeline.get`

```ts
get(runId: string): Promise<PipelineRunDetail | null>;
```

One run with its full stage trail. `null` only for an unknown id — a run that
failed, even before its first stage, is readable (see `errorKind`/`errorMessage`).

**`resumeText`/`report` come from the per-job AGGREGATE, not from this
run.** Every run of a posting merges into one `ai_generations` row (keyed by
`jobUrl`), so `listForJob` can legitimately show three runs while only ONE
document exists. An older run's `status`, `metrics`, `events` and
`stoppedReason` are genuinely its own and never change again; its
`resumeText` is whatever the aggregate holds RIGHT NOW. That is also why the
two write calls below refuse an older run outright rather than silently
editing the shared document.

**The document may be newer than the run, and that is not an error.** Four
things move it: a later run, `ResumePipelineContract.regenerateSection`, a re-check save, and the user's
own editing — applying a fabrication "Remove" is an ordinary hand edit
through the editor's save path. When that happens `report` keeps describing
the version it validated and `report.<slot>.sourceTextHash` stops matching
`resumeText`: render that as the existing "checked before your edits" state,
not as a failure, and do not suppress the report. Verdicts already recorded
survive it — `ResumePipelineContract.resolveFabrication` stamps by
`issueKey` inside the stored report and reads no text.

The one thing a WRITER must not do: persist a wrapper whose slot omits
`fabrications`. The backend merges the wrapper per TOP-LEVEL key, so an
incoming `resume` slot replaces the stored one whole — carrying the review
list (and its decisions) forward belongs to whoever saves.

#### `resumePipeline.listForJob`

```ts
listForJob(jobUrl: string): Promise<PipelineRunSummary[]>;
```

The retained runs for one posting, newest first — at most
`RETENTION_RUNS_PER_JOB` (3), which is what the backend keeps.

#### `resumePipeline.regenerateSection`

```ts
regenerateSection(req: ResumePipelineRegenerateSectionRequest): Promise<PipelineRunDetail>;
```

Re-generate ONE section of a finished run and splice it back in, through
the same primitive the repair loop uses. Rejects `"header"` (and anything
else outside the closed `PipelineSectionKey` grammar) at the boundary.

**Only the posting's LATEST run may be written to** (see `ResumePipelineContract.get`): an older `runId` is rejected with a clear
validation error rather than rewriting the newest run's document. It also
goes through the same admission bucket as `run` and is REFUSED (not queued)
when that bucket is full — surface the retriable error, do not auto-retry.

#### `resumePipeline.resolveFabrication`

```ts
resolveFabrication(req: ResumePipelineResolveFabricationRequest): Promise<PipelineRunDetail>;
```

Record the user's Remove/Keep verdict on ONE surviving fabrication finding.
The run stays `needs_review` until every flagged bullet has one.

Same latest-run rule as `ResumePipelineContract.regenerateSection`:
the report being stamped belongs to the aggregate, i.e. to the newest run.

#### `resumePipeline.onStage`

```ts
onStage(handler: (event: PipelineStageEvent) => void): () => void;
```

Subscribe to the `pipeline:stage` progress stream. Returns an unsubscribe fn.

### Channels — `resumePipeline`

`RESUME_PIPELINE_CHANNELS` in `packages/shared/src/ipc/contracts/resumePipeline.ts`:

| Key                  | Channel                             |
| -------------------- | ----------------------------------- |
| `run`                | `resumePipeline:run`                |
| `get`                | `resumePipeline:get`                |
| `listForJob`         | `resumePipeline:listForJob`         |
| `regenerateSection`  | `resumePipeline:regenerateSection`  |
| `resolveFabrication` | `resumePipeline:resolveFabrication` |

`RESUME_PIPELINE_CHANNELS` registers 5 of this namespace's 6 methods; the rest have no entry in it.

### Types — `resumePipeline`

Declared in `packages/shared/src/ipc/contracts/resumePipeline.ts`.

```ts
/** What `run` hands back: the two ids every later call and every event key on. */
export interface PipelineRunStarted {
  /** `pipeline_runs.id` — the key for `get`, `regenerateSection`,
   *  `resolveFabrication`, and every `pipeline:stage` event's `runId`. */
  runId: string;
  /** The umbrella job id — the key for `jobs.cancel`, for `jobs:event`, and
   *  for the draft stage's display-only `ai:stream` deltas. */
  jobId: string;
}

/**
 * How a run ended. `needsReview` is NOT a failure: the document exists and is
 * usable, but the report carries findings the user has to resolve per bullet
 * (see {@link ResumePipelineContract.resolveFabrication}) — a run in this state
 * must never be presented as clean.
 */
export type PipelineRunStatus = 'running' | 'completed' | 'needsReview' | 'failed' | 'cancelled';

/** One run, without its stage trail — the shape the runs list renders. */
export interface PipelineRunSummary {
  runId: string;
  jobUrl: string;
  /** Which flow produced this run. `"resume"` for this contract; the same
   *  tables host other staged runs under other kinds. */
  kind: string;
  depth: GenerationDepth;
  status: PipelineRunStatus;
  startedAt: number;
  /** When the run reached a terminal state. **`null` while it is still
   *  running** — the backend serializes the row's `Option` as an explicit null,
   *  it is not an absent key, so narrow with `!= null` (as `stoppedReason`
   *  does) rather than `!== undefined`. */
  finishedAt?: number | null;
  /**
   * The backend `StoppedReason` wire token (`done`, `run_timeout`,
   * `max_repairs`, `budgeted`, `cancelled`, …).
   *
   * **Absent/`null` in two cases, and `'done'` is never one of them:** while the
   * run is still going, and for a run that FAILED without recording a reason (a
   * provider error, a store failure). `'done'` means the last stage completed —
   * a failure carrying it would read as a clean finish in any suffix map, which
   * is exactly the bug the backend's `terminal_state` exists to prevent. Treat
   * an absent value on a terminal run as "no further detail", never as success:
   * `status` is the authority on how the run ended.
   */
  stoppedReason?: string | null;
  /**
   * Why a failed run failed, in one of five words — {@link PipelineErrorKind}. Read back from
   * storage through a closed vocabulary: an unrecognised stored value reads as `null`. `null` for a run
   * that did not fail, for a failure that is not a provider failure (a missing résumé, say), and
   * for a run recorded before this field existed.
   */
  errorKind?: PipelineErrorKind | null;
  /**
   * The failure's message. When {@link errorKind} is set this is a fixed, app-authored sentence
   * for that kind — the provider's own text is never passed on, because it can echo prompt or
   * résumé content. Otherwise it is free text only for app-authored validation/config errors
   * (shape-redacted, at most 200 characters, and re-bounded on every read). `null` on a run that
   * did not fail.
   */
  errorMessage?: string | null;
  /**
   * How the cover letter's company research ended, `null` when the run did not research (or
   * predates this field). A letter written after `failed` has no research in it — e.g. the
   * account ran out of credit — which is a different fact from `empty` (nothing found).
   * Research failure never fails the run.
   */
  research?: PipelineResearchStatus | null;
  metrics: PipelineRunMetrics;
}

/**
 * The closed vocabulary of provider failure kinds. `model_output` is the provider answering with
 * nothing usable (a refusal, a cut-off, an empty analysis) rather than failing.
 */
export type PipelineErrorKind =
  'billing' | 'auth' | 'rate_limited' | 'unavailable' | 'model_output';

/**
 * The outcome of a run's company research. `errorKind` is present only on `failed`.
 * `backend` names the search backend that served the lookup (or, on `failed`, the one tried
 * last): the provider's own `native` search, a SearXNG-compatible server, or `exa`. Absent
 * when no lookup ran or the run predates the field.
 */
export interface PipelineResearchStatus {
  status: 'ok' | 'empty' | 'failed';
  errorKind?: PipelineErrorKind;
  backend?: 'native' | 'searxng' | 'exa';
}

/**
 * Counts and durations only — never generated text (ADR-027).
 *
 * **Every field is absent while the run is going** — the row starts with an
 * empty metrics blob and is written once, at the terminal state — so an absent
 * field means "not known yet", never zero. The two that are additionally
 * `null`-able say so.
 */
export interface PipelineRunMetrics {
  /** Provider round-trips this run actually made. */
  calls?: number;
  /** How many of {@link PipelineRunMetrics.calls} were served from the stage
   *  cache instead of a provider. */
  cached?: number;
  /** Repair rounds run (0–2). */
  repairRounds?: number;
  /** Whether the last repair round was REVERTED because it produced strictly
   *  more criticals than the draft it was trying to fix. */
  reverted?: boolean;
  /** Findings in the terminal report. **`null` when the run never produced
   *  one** (it failed before the validate stage): serialized as an explicit
   *  null, so `!= null` — a `0` here means a clean report, and reading the null
   *  as one would present an unvalidated run as clean. */
  issueCount?: number | null;
  /** Criticals in the terminal report — `0` for a run that produced none AND
   *  for one that never validated, which is why {@link
   *  PipelineRunMetrics.issueCount}, not this, distinguishes the two. Never
   *  null. */
  criticalCount?: number;
  ms?: number;
}

/** One run plus everything needed to render its timeline and its report. */
export interface PipelineRunDetail extends PipelineRunSummary {
  events: PipelineRunEvent[];
  /**
   * The deterministic content report stored for this posting's résumé, and for
   * the cover letter when one was in scope. `null` until the validate stage has
   * run. Aggregate state, not a run snapshot — see {@link
   * ResumePipelineContract.get}; compare `sourceTextHash` with `resumeText`
   * before presenting it as current.
   */
  report: PipelineQualityReport | null;
  /** The posting's résumé as stored right now. Empty until the draft stage
   *  completes, and may carry later edits (see {@link
   *  ResumePipelineContract.get}). */
  resumeText: string;
  /**
   * Id of the posting's per-job `ai_generations` row (the aggregate the
   * résumé/report above are read from). Pass it to `documents.exportAndSave`
   * so the export records its template on that row. Absent when the job has no
   * stored row.
   */
  generationId?: string;
}

/** One stage event as persisted (the durable twin of `pipeline:stage`). */
export interface PipelineRunEvent {
  seq: number;
  ts: number;
  stage: string;
  phase: 'start' | 'finish' | 'error';
  /** The stage's own small summary payload — counts, section keys, a stopped
   *  reason. Clamped at the store; never the generated document. */
  artifact: unknown;
}

/**
 * The persisted quality-report wrapper as the pipeline writes it into
 * `AiGenerationRecord.qualityReport`. Structurally the renderer's existing
 * `QualityReport` (`schemaVersion: 2`, per-document slots), with two
 * pipeline-only additions the renderer must tolerate:
 *
 * - `pipeline` is `'quality'`/`'max'` here, not only `'fast'`;
 * - a slot may carry `fabrications`, the per-bullet review list.
 */
export interface PipelineQualityReport {
  schemaVersion: 2;
  pipeline: GenerationDepth;
  generatedAt: number;
  resume?: PipelineQualityReportSlot;
  coverLetter?: PipelineQualityReportSlot;
}

/** One document's slot: its report, its staleness anchor, and any surviving
 *  fabrication findings awaiting a per-bullet verdict. */
export interface PipelineQualityReportSlot {
  report: ContentReportPayload;
  /** djb2 hash of the EXACT text `report` validated — the renderer's existing
   *  staleness anchor, computed Rust-side with the identical algorithm. */
  sourceTextHash: number;
  /** Surviving fabrication findings, in report order. Absent when the run
   *  found none. */
  fabrications?: PipelineFabrication[];
}

/** One flagged bullet awaiting (or carrying) the user's verdict. */
export interface PipelineFabrication {
  /** `<code>#<index>` — echo this back as `issueKey`. */
  issueKey: string;
  code: string;
  /**
   * The offending span, verbatim from the generated document.
   *
   * **Not an edit anchor.** A validator span is routinely a bare token
   * (`"250"`, a single keyword), so deleting "every line containing the
   * evidence" deletes whatever else quotes it — anchor a Remove on
   * {@link PipelineFabrication.line} instead and use this only to SHOW the
   * user what was flagged.
   */
  evidence: string;
  /**
   * The full, trimmed text of the first document line carrying `evidence`, as
   * located by the backend against the exact text it validated — the anchor a
   * "Remove" applies to (match a whole trimmed line, not a substring).
   *
   * **Absent when no honest anchor exists**: the span was not found in the
   * document (an entry re-issued over already-edited text), the line is blank,
   * or it is implausibly long (>1 000 chars — a paste artifact, not a bullet).
   * Treat an absent `line` as "cannot apply automatically", never as a licence
   * to fall back to substring deletion.
   */
  line?: string;
  /**
   * For a finding whose `line` is withheld (a role header, a letter paragraph):
   * the line the evidence sat on, so a `remove` verdict settles once THAT line
   * no longer exists, even if the same word is true elsewhere. Never a deletion
   * anchor. Absent when the occurrence could not be told apart from others.
   */
  context?: string;
  /** `undefined` until the user decides — which is what keeps the run
   *  `needsReview`. */
  decision?: 'remove' | 'keep';
}
```

### Referenced types — `resumePipeline`

- `packages/shared/src/events/pipeline.ts` — `PipelineStageEvent`
- `packages/shared/src/ipc/contracts/resume.ts` — `ContentReportPayload`
- `packages/shared/src/schemas/index.ts` — `GenerationDepth`, `ResumePipelineRegenerateSectionRequest`, `ResumePipelineResolveFabricationRequest`, `ResumePipelineRunRequest`

---

## `scrape`

Contract: `ScrapeContract` in `packages/shared/src/ipc/contracts/scrape.ts`

### Methods — `scrape`

- [`scrape.boards`](#scrapeboards)
- [`scrape.url`](#scrapeurl)
- [`scrape.onProgress`](#scrapeonprogress)
- [`scrape.resolveUrl`](#scraperesolveurl)
- [`scrape.updateDescription`](#scrapeupdatedescription)
- [`scrape.listPostings`](#scrapelistpostings)
- [`scrape.clearPostings`](#scrapeclearpostings)
- [`scrape.listInteractions`](#scrapelistinteractions)
- [`scrape.persistJob`](#scrapepersistjob)
- [`scrape.removeInteraction`](#scraperemoveinteraction)
- [`scrape.hybridSearch`](#scrapehybridsearch)

#### `scrape.boards`

```ts
boards(req: ScrapeBoardsRequest): Promise<{ jobId: string }>;
```

Start a manual multi-board search; resolves with the job id once the scrape is admitted.

#### `scrape.url`

```ts
url(req: ScrapeUrlRequest): Promise<{ jobId: string }>;
```

#### `scrape.onProgress`

```ts
onProgress(handler: (event: ScrapeProgressEvent) => void): () => void;
```

Subscribe to live scrape progress (`scrape:progress`), a coarse
boards-done/total fraction (0..1) emitted after each board finishes.
Returns a sync unsubscribe. Event-only surface, so it has no request
channel in `SCRAPE_CHANNELS` (same shape as `autopilot.onStep`).

#### `scrape.resolveUrl`

```ts
resolveUrl(req: { url: string }): Promise<JobPosting | null>;
```

Resolve a single posting (incl. full description) from its URL.

#### `scrape.updateDescription`

```ts
updateDescription(req: {
    url: string;
    description: string;
    resolved: ResolvedPostingIdentity;
  }): Promise<UpdateDescriptionResult>;
```

Write a freshly-resolved full description back into every store that can
carry a copy of this posting, addressed by `url` (not a board-synthetic
posting id — no reader outside the live cache can supply that): the live
postings cache AND every matching found-job row persisted by an
autopilot, so the match scorer reads the full text instead of the
truncated aggregator snippet wherever the posting was surfaced from.
Takes `{ url, description, resolved: { title, company, url, externalId? } }`
and resolves `'updated'`, `'noMatch'`, `'identityDrift'` or `'unverified'`.

`resolved` is the identity of the posting the description came from. It is
asserted by the CALLER: the check protects honest flows from attaching
another advert's text and never authorizes releasing a hold (only
`autopilot.dismissIdentityReview` does). Each stored copy is checked
against it: a copy that describes a different advert (an aggregator url
that now redirects elsewhere) is NOT written — a found job gets an identity
review instead, and the live cache write is skipped. The description text
is otherwise stored verbatim.

Statuses: `'updated'` — at least one store was written (a cache-only drift
can co-occur);
`'identityDrift'` — a stored copy no longer matches `resolved`, or is
already held (a held row keeps returning this until dismissed);
`'unverified'` — a stored copy exists but nothing was written and nothing
drifted (nothing comparable, or a drift the user already dismissed): keep
the stored text, do not treat the new text as verified; `'noMatch'` — no
stored row or cache entry exists at all.

#### `scrape.listPostings`

```ts
listPostings(): Promise<JobPosting[]>;
```

#### `scrape.clearPostings`

```ts
clearPostings(): Promise<void>;
```

Permanently wipe the entire cached postings list — no selector, no undo; interaction history is unaffected.

#### `scrape.listInteractions`

```ts
listInteractions(filter?: { interactionType?: string }): Promise<
    Array<{
      jobId: string;
      interactionType: string;
      timestamp: number;
      title: string;
      company: string;
      url: string;
      source: string;
      location: string;
    }>
  >;
```

#### `scrape.persistJob`

```ts
persistJob(req: { job: Record<string, unknown>; interactionType: string }): Promise<void>;
```

#### `scrape.removeInteraction`

```ts
removeInteraction(req: { jobId: string; interactionType: string }): Promise<boolean>;
```

Delete a persisted interaction — the real "undo" for `persistJob`,
e.g. reversing an accidental `dismissed` write. Keys on the SAME
`(jobId, interactionType)` pair `persistJob` writes under (the stored
`InteractionRecord.job_id`, not necessarily a cluster/UI key) — passing a
different `jobId` silently removes nothing. Returns `true` when a record
was removed, `false` when there was nothing to remove, so a caller can
tell "undone" apart from "there was nothing there".

#### `scrape.hybridSearch`

```ts
hybridSearch(req: PostingsHybridSearchRequest): Promise<HybridSearchResult>;
```

Rank the live postings cache (or a caller-supplied eligible subset of
it) by lexical + optional dense relevance to a query — see
`commands::hybrid_search` (Rust) for the lexical/dense/fusion/rerank
pipeline. NOT abortable via the invoke promise itself: to supersede an
in-flight search, call `jobs.cancel(queryId)` with the SAME `queryId`
this request was sent with (hybrid search registers against the
app-wide `CancelRegistry` every job kind already cancels through —
there is no separate cancel channel here).

### Channels — `scrape`

`SCRAPE_CHANNELS` in `packages/shared/src/ipc/contracts/scrape.ts`:

| Key                 | Channel                    |
| ------------------- | -------------------------- |
| `boards`            | `scrape:boards`            |
| `url`               | `scrape:url`               |
| `resolveUrl`        | `scrape:resolveUrl`        |
| `updateDescription` | `scrape:updateDescription` |
| `listPostings`      | `scrape:listPostings`      |
| `persistJob`        | `scrape:persistJob`        |
| `removeInteraction` | `scrape:removeInteraction` |
| `clearPostings`     | `scrape:clearPostings`     |
| `listInteractions`  | `scrape:listInteractions`  |
| `hybridSearch`      | `scrape:hybridSearch`      |

`SCRAPE_CHANNELS` registers 10 of this namespace's 11 methods; the rest have no entry in it.

### Types — `scrape`

Declared in `packages/shared/src/ipc/contracts/scrape.ts`.

```ts
/**
 * Identity of the posting a description was resolved from. The backend compares
 * it with every stored copy of the url and refuses to write the text onto a
 * row that describes a different advert (issue #1445).
 */
export interface ResolvedPostingIdentity {
  title: string;
  company: string;
  url: string;
  externalId?: string;
}

/** Outcome of {@link ScrapeContract.updateDescription}. */
export type UpdateDescriptionResult = 'updated' | 'noMatch' | 'identityDrift' | 'unverified';

/** Whether one arm of a {@link HybridSearchResult} actually ran. */
export type HybridSearchArmStatus = 'ran' | 'skipped' | 'unavailable';

export interface HybridSearchArms {
  lexical: HybridSearchArmStatus;
  /** `skipped` when `semanticScoring` is off (the app-wide default); `unavailable` on an embedding failure. */
  dense: HybridSearchArmStatus;
  /** `skipped` when there were fewer than 2 fused candidates; `unavailable` on a rate limit or provider failure. */
  rerank: HybridSearchArmStatus;
}

/** Why a search stopped short of returning ranked results. */
export type HybridSearchOutcome = 'ok' | 'cancelled' | 'staleCorpus';

export interface HybridSearchResult {
  outcome: HybridSearchOutcome;
  /** Ranked posting ids, best first, already limited to the request's `limit`. Empty unless `outcome === 'ok'`. */
  hits: string[];
  arms: HybridSearchArms;
  /** How many postings this search actually ranked over. */
  corpusSize: number;
}
```

### Referenced types — `scrape`

- `packages/shared/src/events/scrape.ts` — `ScrapeProgressEvent`
- `packages/shared/src/schemas/index.ts` — `PostingsHybridSearchRequest`, `ScrapeBoardsRequest`, `ScrapeUrlRequest`
- `packages/shared/src/types/index.ts` — `JobPosting`

---

## `support`

Contract: `SupportContract` in `packages/shared/src/ipc/contracts/support.ts`

### Methods — `support`

- [`support.exportDiagnostics`](#supportexportdiagnostics)

#### `support.exportDiagnostics`

```ts
exportDiagnostics(
    dest: string
  ): Promise<{ success: true; path: string } | { success: false; error: string }>;
```

Build and save a redacted diagnostics zip to the caller-supplied path

### Channels — `support`

`SUPPORT_CHANNELS` in `packages/shared/src/ipc/contracts/support.ts`:

| Key                 | Channel                     |
| ------------------- | --------------------------- |
| `exportDiagnostics` | `support:exportDiagnostics` |

---

## `sync`

Contract: `SyncContract` in `packages/shared/src/ipc/contracts/sync.ts`

### Methods — `sync`

- [`sync.status`](#syncstatus)
- [`sync.configure`](#syncconfigure)
- [`sync.disable`](#syncdisable)
- [`sync.syncNow`](#syncsyncnow)

#### `sync.status`

```ts
status(): Promise<SyncStatus>;
```

Current settings and the last run's outcome (never the token). Read this first:
`disable` and `syncNow` confirm against its `serverUrl`.

#### `sync.configure`

```ts
configure(req: SyncConfigureRequest): Promise<SyncStatus>;
```

Checks the server and the token, then saves the URL and the token (OS keychain),
turns sync on and runs once. Rejects, saving nothing, when the server is
unreachable, speaks another protocol version, or rejects the token. If the first
run is still rejected, the previous settings are put back.

#### `sync.disable`

```ts
disable(): Promise<SyncStatus>;
```

Turns sync off and removes the token. Local data is untouched.

#### `sync.syncNow`

```ts
syncNow(): Promise<SyncStatus>;
```

Runs one sync now. Rejects when sync is off or a run is in progress.

### Channels — `sync`

`SYNC_CHANNELS` in `packages/shared/src/ipc/contracts/sync.ts`:

| Key         | Channel          |
| ----------- | ---------------- |
| `status`    | `sync:status`    |
| `configure` | `sync:configure` |
| `disable`   | `sync:disable`   |
| `syncNow`   | `sync:syncNow`   |

### Types — `sync`

Declared in `packages/shared/src/ipc/contracts/sync.ts`.

```ts
/**
 * Optional self-hosted sync (ADR-051, protocol in `docs/knowledge/sync-protocol.md`).
 *
 * Off by default. The app is a client only: the user runs their own server and gives
 * the app its URL and a token. `configure` checks the server and the token, stores the
 * token in the OS keychain, turns sync on and runs once. It is a Settings UI action
 * only: the agent CLI and MCP tools cannot call it (ADR 0005 class 9). The backend then syncs
 * shortly after launch, every 15 minutes, and on `syncNow`. The token is write-only:
 * sent once to `configure`, never returned or logged.
 */

/** Counts from one sync run. */
export interface SyncRunReport {
  /** Changes downloaded from the server. */
  pulled: number;
  /** Downloaded changes written to this device. */
  applied: number;
  /** Changes from a newer app version, kept until this app is updated. */
  held: number;
  /** Local changes uploaded. */
  pushed: number;
}

export interface SyncStatus {
  enabled: boolean;
  serverUrl?: string;
  /** The server URL is `http://`: traffic is unencrypted unless the link itself
   *  is private (a trusted LAN, Tailscale). The UI must warn. */
  insecure: boolean;
  /** Epoch ms of the last successful run. */
  lastSyncAt?: number;
  /** The last run's error, cleared by a successful run. */
  lastError?: string;
  lastReport?: SyncRunReport;
}

export interface SyncConfigureRequest {
  serverUrl: string;
  token: string;
}
```

---

## `system`

Contract: `SystemContract` in `packages/shared/src/ipc/contracts/system.ts`

### Methods — `system`

- [`system.health`](#systemhealth)
- [`system.getVersion`](#systemgetversion)
- [`system.getLocale`](#systemgetlocale)
- [`system.setLocale`](#systemsetlocale)
- [`system.getPlatform`](#systemgetplatform)
- [`system.accentColor`](#systemaccentcolor)
- [`system.openExternal`](#systemopenexternal)
- [`system.setPerformanceMode`](#systemsetperformancemode)
- [`system.getLaunchAtLogin`](#systemgetlaunchatlogin)
- [`system.setLaunchAtLogin`](#systemsetlaunchatlogin)
- [`system.setCloseToTray`](#systemsetclosetotray)
- [`system.getMetrics`](#systemgetmetrics)
- [`system.checkBrowser`](#systemcheckbrowser)
- [`system.openDevtools`](#systemopendevtools)
- [`system.getProtocolVersion`](#systemgetprotocolversion)
- [`system.agentCliInfo`](#systemagentcliinfo)
- [`system.onAccentChanged`](#systemonaccentchanged)

#### `system.health`

```ts
health(): Promise<RuntimeHealth>;
```

Runtime health snapshot. Two AI-related blocks answer two different
questions: `ai` is the LOCAL Ollama daemon probe (`scope: 'localOllama'`)
— reachable + which model is loaded — while `activeProvider` is the
app's actually-configured generation provider/model (same lookup as
`ai.getActiveConfig`), which may be a cloud provider unrelated to
Ollama's reachability. See `RuntimeHealth`.

#### `system.getVersion`

```ts
getVersion(): Promise<string>;
```

#### `system.getLocale`

```ts
getLocale(): Promise<Locale>;
```

#### `system.setLocale`

```ts
setLocale(locale: Locale): Promise<void>;
```

#### `system.getPlatform`

```ts
getPlatform(): Promise<string>;
```

#### `system.accentColor`

```ts
accentColor(): Promise<{ supported: boolean; color: string | null }>;
```

Best-effort OS accent color. `supported` is true only where we can read it
(Windows, macOS); elsewhere `color` is null and the renderer keeps the
Default accent. Used by the 'System' accent source in Appearance settings.

#### `system.openExternal`

```ts
openExternal(url: string): Promise<void>;
```

Open `url` in the OS default handler (browser/app) — outside this app's own sandbox.

#### `system.setPerformanceMode`

```ts
setPerformanceMode(config: PerformanceBackendConfig): Promise<void>;
```

#### `system.getLaunchAtLogin`

```ts
getLaunchAtLogin(): Promise<boolean>;
```

Whether the app is registered to launch at login (default off).

#### `system.setLaunchAtLogin`

```ts
setLaunchAtLogin(enabled: boolean): Promise<boolean>;
```

Enable/disable launch-at-login; resolves to the resulting OS state.

#### `system.setCloseToTray`

```ts
setCloseToTray(enabled: boolean): Promise<void>;
```

Push the close-to-tray preference to the shell. When enabled, closing the
window hides the app to the tray; when disabled, the window closes / app
quits normally. The renderer's preferences store owns the value (no getter).

#### `system.getMetrics`

```ts
getMetrics(): Promise<AppMetrics>;
```

#### `system.checkBrowser`

```ts
checkBrowser(): Promise<{ detected: boolean; path?: string }>;
```

#### `system.openDevtools`

```ts
openDevtools(): Promise<void>;
```

#### `system.getProtocolVersion`

```ts
getProtocolVersion(): Promise<string>;
```

Returns the IPC protocol version string from the Tauri shell.

#### `system.agentCliInfo`

```ts
agentCliInfo(): Promise<{ exePath: string | null }>;
```

Where this app's own binary lives, as the user should TYPE it when
registering the bundled agent CLI / MCP server with a coding agent.

`exePath` is `null` when the shell could not resolve it at all; a caller
must handle that rather than rendering an empty command. The resolution
rule (including the platform special case where the running process path
is not the path to type) is owned by the Rust side — see the
`system_agent_cli_info` command — and is the SAME helper that writes the
`exePath` field of the agent pointer file, so the two can never disagree.

#### `system.onAccentChanged`

```ts
onAccentChanged(handler: () => void): () => void;
```

Subscribe to OS accent-color changes (Windows personalization). The shell
emits `system:accentChanged` from a WinRT `UISettings::ColorValuesChanged`
watcher; the renderer re-pulls `accentColor` and re-applies the theme
when the accent source is 'system'. No-op on platforms without a watcher
(macOS/Linux rely on the window-focus refetch fallback). Returns a sync
unsubscribe handle.

### Channels — `system`

`SYSTEM_CHANNELS` in `packages/shared/src/ipc/contracts/system.ts`:

| Key                  | Channel                     |
| -------------------- | --------------------------- |
| `health`             | `system:health`             |
| `getVersion`         | `system:getVersion`         |
| `getLocale`          | `system:getLocale`          |
| `setLocale`          | `system:setLocale`          |
| `getPlatform`        | `system:getPlatform`        |
| `accentColor`        | `system:accentColor`        |
| `openExternal`       | `system:openExternal`       |
| `setPerformanceMode` | `system:setPerformanceMode` |
| `getLaunchAtLogin`   | `system:getLaunchAtLogin`   |
| `setLaunchAtLogin`   | `system:setLaunchAtLogin`   |
| `setCloseToTray`     | `system:setCloseToTray`     |
| `getMetrics`         | `system:getMetrics`         |
| `checkBrowser`       | `system:checkBrowser`       |
| `openDevtools`       | `system:openDevtools`       |
| `getProtocolVersion` | `system:getProtocolVersion` |
| `agentCliInfo`       | `system:agentCliInfo`       |

`SYSTEM_CHANNELS` registers 16 of this namespace's 17 methods; the rest have no entry in it.

### Referenced types — `system`

- `packages/shared/src/types/index.ts` — `AppMetrics`, `Locale`, `PerformanceBackendConfig`, `RuntimeHealth`

---

## `updater`

Contract: `UpdaterContract` in `packages/shared/src/ipc/contracts/updater.ts`

### Methods — `updater`

- [`updater.check`](#updatercheck)
- [`updater.download`](#updaterdownload)
- [`updater.install`](#updaterinstall)
- [`updater.changelog`](#updaterchangelog)
- [`updater.onStatus`](#updateronstatus)

#### `updater.check`

```ts
check(): Promise<UpdateCheckResult>;
```

Trigger a check. Resolves with the outcome (also emitted on `onStatus`).

#### `updater.download`

```ts
download(): Promise<void>;
```

Download the update `check` found. Resolves either way — the shell
reports failure on the `updater:status` stream, not by rejecting. On a
packaged install the shell refuses instead (the store/sandbox owns
updating); that refusal is defence in depth for a non-renderer caller
such as the agent CLI, since this signature discards it and the UI never
offers the action once it has seen a `managedBy` value.

#### `updater.install`

```ts
install(): Promise<void>;
```

Install the downloaded update and relaunch. Same packaged-install
caveat as `download`.

#### `updater.changelog`

```ts
changelog(): Promise<ChangelogResult>;
```

Recent release history (newest first) for the in-app changelog.

#### `updater.onStatus`

```ts
onStatus(handler: (status: unknown) => void): () => void;
```

### Channels — `updater`

`UPDATER_CHANNELS` in `packages/shared/src/ipc/contracts/updater.ts`:

| Key         | Channel             |
| ----------- | ------------------- |
| `check`     | `updater:check`     |
| `download`  | `updater:download`  |
| `install`   | `updater:install`   |
| `changelog` | `updater:changelog` |

`UPDATER_CHANNELS` registers 4 of this namespace's 5 methods; the rest have no entry in it.

### Types — `updater`

Declared in `packages/shared/src/ipc/contracts/updater.ts`.

```ts
/** One release entry surfaced in the in-app changelog. */
export interface ChangelogRelease {
  /** Version without a leading `v` (e.g. `"0.28.0"`). */
  version: string;
  /** Release title, if GitHub has one. */
  name: string | null;
  /** Release notes body (Markdown), if any. */
  body: string | null;
  /** ISO 8601 publish timestamp, if any. */
  publishedAt: string | null;
  /** GitHub release page URL. */
  url: string;
  prerelease: boolean;
}

/** Result of {@link UpdaterContract.changelog}. Never rejects — errors surface here. */
export interface ChangelogResult {
  releases?: ChangelogRelease[];
  error?: string;
}

/** Result of {@link UpdaterContract.check}. Mirrors the shell's `updater_check`
 *  JSON: an available update with its version, no update, or an error string.
 *  `downloaded`/`downloading` are only ever `true` together with `available`
 *  — the backend refuses to discard a download already finished or in
 *  flight, and reports that state back instead of re-fetching, so a
 *  returning caller can re-attach rather than restart. Detailed progress
 *  still arrives via the `updater:status` event stream. */
export type UpdateCheckResult =
  | { available: true; version: string; downloaded?: boolean; downloading?: boolean }
  | {
      available: false;
      /** Present only on a **packaged** install — Microsoft Store (MSIX) or
       *  Snap: that flavour's store/sandbox delivers updates for it, so the
       *  shell answers without ever contacting GitHub — no check, no
       *  background poll, and `download`/`install` refuse. Absent on every
       *  other install, where `available: false` keeps its plain "you are
       *  up to date" meaning. */
      managedBy?: 'msstore' | 'snap';
    }
  | { error: string };
```
