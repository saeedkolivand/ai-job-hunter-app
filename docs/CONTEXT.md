# AI Job Hunter — Context Glossary

Shared vocabulary for the AI Job Hunter desktop app, resolved during design/grilling
sessions. This is a **glossary only** — definitions of project-specific terms, not a
spec and not implementation notes. Pick one word per concept; list rejected synonyms
under _Avoid_. Grow it lazily as terms are resolved.

## UI controls (`@ajh/ui` design system)

**Switch**:
The binary on/off control rendering ARIA `role="switch"` (a sliding track + thumb). The
single `@ajh/ui` primitive for boolean toggles; supports a `size` and an optional
inline label.
_Avoid_: Toggle, ToggleSwitch, checkbox (when a switch is meant)

**SegmentedControl**:
The control for choosing exactly one option from a small fixed set of mutually-exclusive
segments. Distinct from a Switch, which is boolean.
_Avoid_: Tab bar, radio group (when the segmented control is meant)

## Domain — Privacy & network

**Local-first privacy boundary**:
The guarantee that the user's **personal data** — résumés, generations, applications,
tracked job data, and credentials — lives in a local database on the device and is never
collected by an app-operated backend or behavioural analytics. It is **not** a claim that this data
never leaves the machine: the app sends data out to services the user configures or invokes —
notably the **AI provider**, which receives the résumé and job text it is asked to generate
from — plus job-board scraping, opt-in web search, the updater check, user-typed location
autocomplete, and opt-in enrichment. The app's own outbound reporting is limited to
**crash reporting** (below). See [ADR 0005](knowledge/decision-records/0005-network-egress-privacy-boundary.md).
_Avoid_: "the only outbound calls are…" (an over-absolute phrasing — the boundary is about
storage/telemetry, not call count), "no network" / "fully offline" (untrue; scraping is core),
"personal data never leaves the device" (untrue — the AI provider receives the résumé + job text)

**Search backend**:
The service that returns **web results** for company research. It is **not an AI
provider**: it retrieves, it cannot generate, and it is configured on its own axis.
Research is always two steps — the search backend retrieves, the **AI provider**
synthesizes the brief. Which backend serves a given pass, and why a provider that can
already search is never redirected to a fallback, is decided in
`commands/ai_provider/search` and explained in
[ADR 0023](knowledge/decision-records/0023-web-search-is-a-separate-axis-from-the-ai-provider.md).
_Avoid_: calling it a "search provider" or listing it among AI providers; "web search is
on" as a synonym for the research toggle — the toggle asks for a brief, the backend is
what can serve one

**Enrichment egress**:
An outbound call the app makes **on its own initiative** to decorate data the user did not
ask about, trading a **public identifier** for optional presentation data (the canonical
case: a company name → Clearbit logo). Must be **opt-in, default OFF, CSP-scoped** to the
minimum hosts, and send no personal data. Distinct from **core egress** (AI provider,
scraping) which is required for the feature to function.
_Avoid_: tracking, telemetry (enrichment sends no behavioral data); also avoid calling a
**user-initiated lookup** enrichment — see below

**Crash reporting**:
The one **first-party-initiated** egress and the one class that is **default ON**: when the
desktop app fails, a redacted error report goes to Sentry (what it carries is owned by
[ADR 0020](knowledge/decision-records/0020-crash-reporting.md) and its #1525 amendment). Gated on `enabled && consentShown` — the default is on but nothing is sent until the
setup wizard has shown the choice — and every event is redacted with the same `redact_token`
pipeline as the diagnostics bundle. Desktop only; the extension is excluded so its AMO
`data_collection_permissions: ['none']` stays true. See [ADR 0020](knowledge/decision-records/0020-crash-reporting.md).
_Avoid_: "analytics", "telemetry" as a synonym (no behavioural or usage events are collected —
only failures), "anonymous usage data", and any phrasing implying documents or job data are
included

**User-initiated lookup**:
A call the user directly invoked by typing into a field and waiting for its result —
location autocomplete and job search. Explicitly **exempt** from the enrichment
opt-in/default-OFF rule ([ADR 0005](knowledge/decision-records/0005-network-egress-privacy-boundary.md) exemption
clause): these are the feature, not a garnish, so a toggle would just break them. The
exemption holds only while all three of user-initiated, no-personal-data (only the literal
typed text), and Rust-side via `net::http` hold. Location autocomplete additionally answers
from a **bundled offline GeoNames index**, so the common case makes no call at all; only an
unmatched query reaches Photon.
_Avoid_: "OpenStreetMap/Nominatim city suggestions" (Nominatim was retired — its usage
policy forbids autocomplete), "opt-in location autocomplete" (it is not, by design)

## Domain — Generation & Languages

**Target language**:
The language the output résumé or cover letter must be written in. Wire `targetLanguage` (TS) or Rust
`target_language`, persisted as `ai_generations.target_language`. Derived from the job ad's detected language,
never from the source résumé. An empty value on the wire means detection did not succeed: the run still
uses a default, but nothing is stored, so a guess can never become the preferred value on a later run.
See **source résumé language** and **job-ad language** below for the evidence sources.
_Avoid_: using the source-résumé language as a fallback, guessing when detection is absent

**Source résumé language**:
The language the candidate's stored résumé is written in. Wire `resumeLanguage`, persisted as
`ai_generations.resume_language` — a different column from `DocumentRecord.locale`, which is the stored
document's own tag. Diagnostic only; never used as the generation target, and never read by the tailor
flow's language resolution. Written unconditionally by `extractMetadata`, so unlike **target language**
it carries no confidence guarantee — which is exactly why it must not be consulted as a target.
_Avoid_: using this to set the target language (the job ad is the authority); conflating with `target_language`

**Job-ad language**:
The posting's own language, detected on ingest. Wire `jobAdLanguage`. The primary evidence for determining
the **target language**. Detected renderer-side with **franc** (`detectLanguage`), which reports no
confidence score — it gates on length and returns `'unknown'` when it cannot tell, and only a non-unknown
answer commits the target. Do not confuse this with the reliability bar on Rust's **whatlang**-based
`detected_language` (`documents::keywords`), which validates the GENERATED output after the fact and
never picks the target — that bar is the library's own, owned by that function, not restated here.
Two detectors, two questions. Distinct from
the posting's country market (a German posting can still target English, e.g. a tech company branch
in Germany hiring globally). Handled by the scraper/import path; not user-configurable.
_Avoid_: conflating with market/locale; assuming it matches the company's location country

**Market**:
An etiquette + page-size identifier (`us`, `de`, `intl`) resolved from the job's country by the scraper.
Governs letter conventions (salutation, sign-off, date format), résumé section order and paper size for
export. **Not a language** — a German job ad targeting English still follows `de` market conventions if
the company is in Germany. Contracts: `QualityInput::market`, `crate::locale::{letter,resume}`, and
`resolveMarket` on the renderer side.
_Avoid_: using it as a language tag; conflating with UI/i18n language

**Locale**:
Overloaded term — two meanings in different contracts. (1) Document-level **language tag** (`ISO-639-1`:
`en`, `de`, etc), stored as `DocumentRecord.locale`, set on import or generation if detected confidently.
(2) In `export/` and `packages/prompts/src/locale`, the **market** sense above (an etiquette identifier).
The two should never be confused; consult the owning module for which sense is meant.
_Avoid_: relying on context clues; always use the owning module's own definition when in doubt

**UI language**:
The app's interface language (`i18n`, selected by the user in Settings). Independent of all the above
— a German UI may generate documents in English from an English job ad, or any combination. Wired via
`@ajh/translations` and the `useTranslation()` hook; never affects generation or export language choices.
_Avoid_: changing generation language when the user changes UI language

## Domain — Matching

**Match score**:
The 0–100 fit signal between one résumé and one job posting: an **ATS/keyword** coverage
component always, plus an optional **semantic** (embedding-similarity) component. Computed
**on demand, per job**, when the user opens a posting — not batch-precomputed.
_Avoid_: "relevance", "rank" (the score is per-pair fit, not a cross-posting ordering)

**Semantic scoring** (a.k.a. hybrid matching):
The optional embedding-similarity half of a Match score. **Default OFF** (keyword-only);
opt-in via the Embeddings setting. When a caller omits the flag, the default is the
documented app-wide default — **OFF**. Turning it on costs an embedding call and yields a
blended score (semantic + ATS).
_Avoid_: defaulting semantic ON for any caller (including agent tools); "hybrid search"
(the removed Cmd+K surface — gone, not this)

## Domain — Applications

**Application**:
A user's tracked pursuit of one job. The shared spine that the three application
origins (the AI Generate page, an Autopilot run, the Jobs/postings page) all write to,
and that the Documents page reads. It is distinct from the docs produced for it: one
Application can have zero or many tailored resumes/cover letters. Its lifecycle status is
user-mutable (it is _not_ the derived "applied" badge, which only asks "does an Application
for this URL have a status past `saved`?").
_Avoid_: Job (a posting is not an application), Generation/SavedDocument (the produced
artifact is not the pursuit), Interaction (a one-off logged event, not the mutable state)

**Application status**:
The user-mutable lifecycle stage of an Application. Canonical set (registry-backed,
any→any transitions — truth-tracking, not an enforced workflow):
`saved → applied → screening → interviewing → offer → accepted`, plus the off-funnel
outcomes `rejected`, `ghosted`, `withdrawn`. Terminal: `accepted`/`rejected`/`withdrawn`;
`ghosted` is soft-terminal (reopenable). `saved` is the only pre-apply stage.
_Avoid_: JobStatus (already taken — the async-execution lifecycle of a background job:
queued/running/streaming/…); "stage" and "status" are used interchangeably for this.

**Next step**:
The one action an Application page suggests first (or none), derived on every render from the
Application status, whether it has a **Generation**, and its follow-up date; never stored. The set
of suggestions is owned by `nextStep` in `apps/desktop/src/renderer/features/applications/lib/next-step.ts`. Not the
Dashboard tile, which nudges app setup (résumé, AI provider, first job), not one Application.
_Avoid_: next action (that is the stored follow-up date the user sets)

**Generation** (a.k.a. Document):
A produced artifact for an Application — a tailored résumé and/or cover letter, plus its
mode/languages/answers/brief. Formerly the `ai_generations` row doubled as "the
application aggregate"; that role moves to the **Application** table. A Generation is now a
**child** of an Application (`application_id`); an Application has zero or one child Generation
today—the save path merges by normalized URL and the single row carries both the résumé and
cover-letter columns. The FK permits many, reserved for a future flow that splits them.
_Avoid_: Application (the pursuit ≠ the artifact); calling the generation row "the
application aggregate" (historical comment — superseded)

**Status event**:
One immutable record of an Application status transition (`from → to` at a timestamp, with
optional note). The append-only history behind the timeline/funnel; current status is the
Application's own field (not derived) for cheap querying.
_Avoid_: Interaction (the viewed/opened/applied event log on postings is a separate concept)

**Application origin**:
Where an Application was first created. Canonical triggers: **Save** (a Jobs-page posting
or browser-extension import → `saved`), **Generate** (AI Generate produces docs → `saved`; preparing documents is not a submission, #1447), **Manual** ("Track a job" — e.g. applied outside the
app), and **Backfill** (legacy row migration). Dedup on create by normalized `jobUrl`; no
URL ⇒ a new Application. The browser extension is a **Save** origin (Feature 2).
_Avoid_: source (already means the job-board id on a JobPosting, e.g. greenhouse)

**Extension import**:
Importing a job from the browser via the local WebSocket bridge (Feature 2). The
extension sends `{ url }` (URL mode, app resolves) or `{ url, html }` (Scan mode, app
parses the authenticated DOM). The browser is a **Save** Application origin. The bridge
server listens on `127.0.0.1` loopback, validates the Origin header and per-frame pairing
token, and guards the import URL against SSRF (DNS-rebinding-safe via IP pinning).
_Avoid_: scrape (the headless board path), Apply (extension imports are Saves)

**Job tools**:
The four page-scoped action buttons — Import this job, Check fit, Fill this form, Save my
answers from this page — mounted by BOTH the popup and the side panel from one shared
component (`apps/extension/src/job-tools/job-tools.ts`), gated on a per-tab trust signal
the panel needs (the toolbar-click gesture the popup always implicitly has) and the popup
structurally never does. See
[ADR-045](knowledge/decision-records/adr-045-job-tools-panel-parity-and-trust-gate.md).
_Avoid_: Answer tools (the separate, older shared component for drafting/iterating on an
**Application question** — Job tools never drafts anything)

**Launcher**:
The popup's role in the redesigned extension surface split: connection state, the current
page's detected context, the gesture-bound page actions, and a way into the **Workspace**.
Nothing that needs a second screen belongs here. See `apps/extension/src/popup/popup.ts`.
_Avoid_: "the popup" as a synonym once a feature needs more than a glance — that belongs in
the Workspace instead

**Workspace**:
The side panel's role: the tabbed home of everything that outlives one click — answers,
documents, prep, and the entry point into Settings. See `apps/extension/src/sidepanel/sidepanel.ts`.
_Avoid_: "the side panel" as a synonym for one tab inside it (each is a tab of the Workspace,
not a separate surface)

**Autofill** (a.k.a. assisted autofill):
The inverse of **Extension import**: the extension writes the user's **own** Contact
Profile fields (fullName, email, phone, location, linkedin, github, website) _out_ onto
the application form on the current page, instead of reading a job _in_. **User-initiated**
(a click, via `activeTab` + `executeScript` — no broad host access), fills **empty** fields
only via a generic label/`autocomplete`/`name` matcher, **never submits**, and is
**transparent** (shows what it filled). PII is **fetched fresh** from the desktop over the
same authenticated bridge (`profile.get` → `profile.result`) at fill time and **never
persisted** in `chrome.storage`. **Opt-in, default OFF, enforced desktop-side** — the app
refuses `profile.get` when the toggle is off. See [ADR 0009](knowledge/decision-records/0009-assisted-autofill.md).
_Avoid_: auto-apply / auto-submit (autofill never submits — the human does), scrape
(that's the inbound import path), "fills every field" (empty + unambiguous fields only;
no file upload; complex ATS partial)

**Application question**:
A free-text prompt on an application form that the extension can name from the page (a
labelled text field or textarea, after the ambiguous-label denylist), or that the user
pastes in by hand when the page names it badly. The unit the Answer tools work on; two
identically labelled fields are two questions, told apart by position.
_Avoid_: form field (the field is where the answer lands; the question is what is asked),
prompt (reserved for what is sent to a model)

**Saved answer**:
Text the user actually submitted for an **Application question** on an earlier application,
stored per **Application** so one company's wording never silently becomes another's. A
saved answer can be **suggested** for a similar question elsewhere, always with its origin
shown. Free, local, gated by the **Autofill** opt-in.
_Avoid_: answer history, template

**Draft**:
Model-written text for one **Application question**, grounded in the user's own résumé and
the matched job, that exists only in the session until the user copies it or accepts it
into a field they chose. Billable, gated by its own opt-in, never written to a page on its
own. A **rewrite** is a draft derived from existing text plus an instruction rather than
from the question alone.
_Avoid_: suggestion (that word is reserved for a **Saved answer** offered by similarity),
answer (a draft is not the user's answer until they make it one)

**Outreach**:
A message to one named person about an **Application**, kept with that person's contact record
and tagged with a **purpose**: a referral ask, a cold introduction to a recruiter or hiring
manager, a follow-up after applying, or a thank-you after an interview. The referral helper is
the referral purpose of outreach. Everything about the person is typed by the user, never
looked up (ADR-011).
_Avoid_: email (outreach can be a LinkedIn message), Draft (reserved for Application questions)

**Skill gap**:
A keyword that recurs in the job descriptions of the user's rejected or ghosted Applications
and is absent from their default résumé. Counted across Applications, derived deterministically
on every read, never a model opinion, and shown only above the minimum sample.
_Avoid_: missing keywords (that is one posting's Match score detail, not a cross-Application
pattern)

**Agency posting**:
A job posting whose company name matches one in the built-in or user-extended recruitment-agency list
(personnel staffing, HR consulting, temp placement agencies). Filterable via a renderer session flag
(`hideAgency` on `JobsSlice`). Distinct from a **normal posting** sourced directly from an employer or
ATS board.
_Avoid_: "staffing job", "recruiter posting" (agency posting is the precise domain term)

**Canonical member**:
The representative posting selected from a cluster to display as the single row. Chosen by a stable
precedence rule (has-description > direct board > aggregator > newest > key ascending). Never persisted;
recomputed at every ingest. The cluster's other members surface in the detail pane as "All sources" links.
_Avoid_: "cluster representative", "primary posting" (canonical member is the standard term)

**Cluster**:
A recomputed grouping of postings judged to be the same real-world job across multiple boards. Membership
is transient (never persisted, only displayed); clustering is deterministic and runs at every ingest after
scrape or autopilot refresh. User "not a duplicate" verdicts persist as pair tombstones. Clusters never
block results — a below-threshold cluster still displays all members.
_Avoid_: "duplicate group", "posting group" (cluster is the standard domain term); persisting clusters
in the database (they are recomputed on-demand)

**Pair tombstone**:
A persisted user verdict that two canonical job keys are NOT duplicates. Stored unordered as key pairs in
`dedup.db` (with invariant `key_a < key_b`). Survives re-scrapes and is used to block cluster joins
across the pair. Deletion and merge-back are deferred fast-follows.
_Avoid_: "split verdict", "negative dedup" (pair tombstone is the standard architecture term);
conflating with cluster membership (tombstones block joins, they don't define membership)

**Pairing token**:
The per-install shared secret that authenticates the browser extension to the local
bridge. **In protocol v2 it is never transmitted** — it is used only as the
**HMAC-SHA256 key** in a mutual challenge-response handshake (each side proves it knows
the token over exchanged per-connection nonces; token stays on both machines). Generated
on app first-run, persisted to the app data dir (per-user file perms), rotatable via the
`extension_bridge_regenerate_token` IPC command, and shown in Settings to copy/paste into
the extension. 256-bit random, lowercase hex. See [ADR 0010](knowledge/decision-records/0010-bridge-hmac-handshake.md).
_Avoid_: API key, credential (it authenticates only to the local app, never remote);
"sent on every frame" / a `token` field on the wire (v1 behavior — v2 never puts the
token on the wire)

**Connection phase**:
The bridge/extension link state the popup renders. Canonical set: `app_not_running`
(desktop unreachable — also where an **ambiguous silent socket-close** folds, because the
v2 desktop rejects a bad proof by closing **without a reply**, indistinguishable from a
crash, so it stays recoverable), `searching` (probing/reconnecting), `not_paired` (no token
stored), `bad_token` (a real, **unambiguous** auth failure — the peer sent an `auth.ok`
whose **`serverProof` fails verification**, i.e. a rogue/mismatched server; the extension
sends zero PII), `outdated` (a **protocol-version mismatch** — a v2 extension reached a v1
desktop or vice versa; the user must update the app/extension), and `connected` (the
**mutual** handshake verified — the only state in which `import`/`profile.get` frames are
sent). See [ADR 0010](knowledge/decision-records/0010-bridge-hmac-handshake.md).
_Avoid_: inferring `bad_token` from a silent close/timeout (v2 auth failure closes with no
reply → ambiguous with a crash → treat as recoverable `app_not_running`, never falsely
accuse a good token); an `auth_timeout` phase

**Scan mode** vs **URL mode**:
Two import paths on the extension bridge. **Scan mode** sends the rendered (authenticated)
DOM (`{ url, html }`) — no network call needed; the app parses the posted HTML via the
fetch-free parser. **URL mode** sends just the link (`{ url }`); the app's backend scraper
resolves the URL (headless browser, redirects, JavaScript rendering). Scan mode is
preferred when the extension can supply the DOM (no auth wall); URL mode is the fallback
for link-only saves or when the extension can't intercept the HTML.
_Avoid_: conflating with the headless scraper (which is the impl detail of URL mode)

## Domain — Scraping

**Discovered company**:
An (ats, slug) pair harvested passively from posting URLs at ingest/import time. Persisted in
`discovered_companies` store with frequency counts and source tracking. Ranked by seen-count in
the slug typeahead and merged with curated seeds. A user may star a discovered company to watch it.
See ADR-030.
_Avoid_: company slug (the slug is the identifier; the pair is discovered), discovered slug

**Watched company**:
A starred discovered company. Watched companies are resolved at run time from the current
starred set and used by autopilot to fan out to per-company ATS scrapers. Distinct from a frozen
list — star changes propagate immediately without re-editing the autopilot. See ADR-030.
_Avoid_: starred company (technically correct but verbose), pinned company (watching is distinct
from UI pinning in the nav)

**Company page**:
The per-company screen for a saved company: its contacts and its **Company research**.

**Company research**:
A user-started lookup on a saved company that gathers public information about it and stores the whole result locally: a **Company brief**, the résumé fit, open roles, website facts, news and GitHub activity (shape: `CompanyResearch` in `packages/shared/src/ipc/contracts/companyResearch.ts`).

**Company brief**:
The company summary written from the company's own web pages, one part of a **Company research** result; the résumé fit is a separate part (shape: `ResearchBrief`, same file).

**Email hook**:
A short, company-specific opening line drawn from a **Company brief**, for the user to use when writing to a contact there.

**Company slug**:
The ATS-specific company identifier embedded in career-page URLs. Examples: `greenhouse.io/boards/{slug}`,
`lever.co/v0/postings/{slug}`, `{slug}.personio.de`. URL-encoded for path-position boards; DNS-label-validated
for subdomain-position boards. Exact casing matters for some ATS platforms (Ashby). See ADR-030.
_Avoid_: company id (slugs are distinct from numeric database ids), board slug (the slug is
company-specific, not board-wide)

## Domain — Export & templates

**Document accent**:
The per-export document color override — an optional hex applied to **one** exported
résumé or cover letter that recolors the chosen template's accent role. It is **not
persisted** and **never reads `ThemePrefs`**; `None` (the default) leaves the template's
built-in palette untouched. Distinct from the app-UI **accent color** — the interactive-
element tint of [ADR 0004](knowledge/decision-records/0004-single-source-user-customizable-accent-color.md), a
durable user preference. See [ADR 0007](knowledge/decision-records/0007-document-color-is-a-knob-not-a-template.md).
_Avoid_: accent color (ambiguous — that already means the app-UI tint), theme accent,
brand color

**Letter layout**:
The arrangement/composition of a cover letter — `classic` / `refined` / `banded` / `navy` / `sidebar` / `monogram` —
independent of the résumé template. The palette and fonts always **inherit** from the
selected résumé template (via `style_from_template`); market conventions (date position,
subject line, recipient block) own the semantics. A layout owns arrangement only. Decorative elements (band in Banded, rail in Sidebar, initials device in Monogram) drop under ATS mode while core semantics remain.
_Avoid_: letter template, letter style (LetterStyle is the inherited-palette carrier in
code, not the arrangement)

**Template tier**:
The honesty label on a résumé template: `ats` (single-column, parser-safe) or `design`
(photo / multi-column, visually rich). Metadata only, **no render behavior** — it groups
the gallery and picks which templates surface the ATS-mode toggle. A design-tier template
collapses to a linear single column (and drops its photo) when ATS mode is on. See
[ADR 0007](knowledge/decision-records/0007-document-color-is-a-knob-not-a-template.md).
_Avoid_: premium tier, template category

## Domain - Landing experience

**CURRENT ARCHITECTURE** — Landing is a **Next.js 15 static-export workspace package** at
`apps/landing/`, deployed as flat files to GitHub Pages via `pages.yml`. All authored pages
are routes (`home`, `creature`, `how-it-works`, `privacy`, `download`); third-party artifacts
(dashboards, benchmarks, storybook) stay in `public/` as passthrough. Parity gate (`check:parity`)
ensures byte-shape matching with the legacy static layout. See [ADR 0018](knowledge/decision-records/0018-landing-nextjs-static-export.md)
for full decision record.

**SUPERSEDED** — The TERMINAL VELOCITY scroll-film (ADR 0016, 0015, parts of 0014) was
abandoned mid-M4 on 2026-07-20 after three merged milestones; all WebGL infrastructure, film
concepts (playhead, scroll-film, scenes, quality governor, VAT, shader standards), and
Experience-gate machinery are **retired**. Entries below are definitions for reading the retired
ADRs only; they are not in active use.

**Authored page**:
A hand-written, user-facing page in the landing site, ported as a Next.js route under
`src/app/`. Examples: home (root), creature, how-it-works, privacy, download. Distinct from
**Passthrough artifacts** (CI-owned, served verbatim from `public/`).
_Avoid_: "component" (pages are full routes), "generated page" (they are hand-authored)

**Passthrough artifact**:
Third-party or CI-owned files served verbatim from `public/` at build time (copied unchanged
by Next.js static export). Examples: benchmarks (index.html + data.js), storybook (when present). Never built or transformed by Next, only deployed
as-is. Distinct from **Authored pages** (hand-written routes) and **Docs routes** (e.g., `/agent-system`,
`/mission-control`, `/architecture-map` — typed-data Next.js routes under the docs tier).
_Avoid_: "static assets" (too generic), "public files" (ambiguous — could mean any `public/`
content)

**Marketing tier** vs **Docs tier**:
Two visual skins on the landing site. Marketing tier (pages 1–4: home, creature, how-it-works,
privacy) preserves the original hand-authored design and brand tone. Docs tier (planned future,
PR2–PR4: `/mission-control` + `docs/` pages) uses a unified, separate visual language. They
share no design language; marketing skin is protected from future refactoring. See
[ADR 0018](knowledge/decision-records/0018-landing-nextjs-static-export.md).
_Avoid_: "landing pages" / "public pages" / "web pages" (imprecise); using one tier's design
for the other

**Mission control**:
The full-repo dashboard at `/mission-control` (PR2, ADR-0018): a single-page app that
surfaces repo-wide metrics (releases, recent changes, DORA-lite health), accessible to signed-in users
via GitHub PAT. Shipped in PR2; replaces the scattered `ci-dashboard.html` passthrough with a unified
docs-tier interface. Supports safe-tier write actions (e.g. manual workflow dispatch). The old
ci-dashboard URL is a clean rename with no redirect stub (owner decision).
_Avoid_: "admin panel" (it is a dashboard, not an admin control), "metrics page" (it does more
than metrics)

**Semantic layer**:
The prerendered content HTML that is always in the DOM - what the visitor reads when the GL
experience does not mount. Same page, not a second destination.
_Avoid_: "fallback page" as a separate URL

**Experience gate**:
The single capability check that decides whether the GL experience mounts over the Semantic
layer. See the ADR for the exact conditions.
_Avoid_: scattered feature detection (the decision lives in one gate)

**TERMINAL VELOCITY**:
The active landing concept ([ADR 0016](knowledge/decision-records/0016-terminal-velocity-scroll-film-landing.md)): a
realistic CG **scroll-film** (~2:40) retelling `landing/index.html`'s story as one continuous
vertical fall-then-rise, scrolled to watch. Replaces RIPBOOK. The name plays on two meanings:
the screen (terminal) and the physics of the fall (terminal velocity).
_Avoid_: RIPBOOK / notebook (retired), "the landing animation" (it is a directed film, one shot)

**Scroll-film**:
The form TERMINAL VELOCITY takes: a single continuous camera shot where **scroll is the
playhead**, fully reversible, with no page/section cuts. Distinct from the retired RIPBOOK
per-Page notebook model.
_Avoid_: slideshow, scrollytelling sections (there are no discrete DOM sections driving it - one
timeline); "video" (it is real-time GL, not a media file)

**Playhead**:
The film's 0->100% timeline position, mapped 1:1 from native scroll (~2:40 of runtime).
Reversible - scrolling up rewinds. Interactions never move it (determinism is load-bearing).
_Avoid_: "scroll progress" used loosely (the playhead is a time axis the whole render is a pure
function of); global `t` (that was the RIPBOOK scroll variable)

**Scroll map** (the 9 scenes):
The ordered set of nine scenes the playhead runs through: Cold open, The canyon, The surface
(splash), The deep, Blackout, The catch, The ascent, Dawn, Finale/credits. See the ADR for
each scene's range and beat. The TERMINAL VELOCITY analogue of RIPBOOK's 9 Pages, but scenes
are camera moments in one shot, not discrete rippable pages.
_Avoid_: Pages (retired), Beats (the older 0014 term), "chapters" when the scene ranges are meant

**Depth gauge**:
The film's diegetic progress indicator - meters below sea level shown in the chrome. Because the
whole film is one vertical axis, depth IS progress; paired with the timecode (00:00 -> 02:40).
Replaces RIPBOOK's Desk-pile odometer.
_Avoid_: progress bar (there is none - depth + timecode are the only progress UI), Desk pile (retired)

**Letterbox chrome**:
The cinematic frame drawn over the film: top/bottom bars carrying hand-lettered act titles and
captions, plus the always-available projector-slate menu chip (download, GitHub, privacy, the
creature, skip-to-end). The only web chrome besides the timecode + depth gauge.
_Avoid_: "the nav bar" / "the header" (it is diegetic film framing, not web UI); HUD (that names
the robot-lens in-world overlay, a different thing)

**Style frames**:
The nine approved FLUX.2 color-script frames rendered 2026-07-18 - the look-dev ground truth for
grade, lighting arc, and mood per scene. Stored outside the repo; referenced, never checked in.
_Avoid_: concept art (broader), storyboard (that is shot blocking, not the color script);
treating them as shippable assets (they are reference only)

**VAT** (Vertex Animation Texture):
A baked simulation stored as a texture and played back by sampling at time t (via `three-vat`) -
used for the splash crown (a Houdini FLIP bake). Scrubbing a VAT is deterministic and reversible
for free, which is why heavy sims are baked, not run real-time.
_Avoid_: "the water sim" (the bounded Gerstner water patch is separate and real-time); running
FLIP live (the crown is pre-baked)

**Quality governor**:
The runtime tiering system (TERMINAL VELOCITY): detect a startup tier at load, then dynamically
adjust at runtime via a frame-time loop with **hysteresis** - downgrade when performance drops
below a threshold, upgrade when it recovers above a higher threshold, with a cooldown between
changes. Turns knobs in a fixed priority order: pixel ratio, post samples, geometry density,
effect toggles. Thresholds and per-tier ladders are locked in [ADR 0016](knowledge/decision-records/0016-terminal-velocity-scroll-film-landing.md).
_Avoid_: "auto quality" (the order and hysteresis are deliberate, not a bare fps flip-flop);
the RIPBOOK boil-tier scheme (retired)

**Journey** (superseded - [ADR 0015](knowledge/decision-records/0015-ripbook-notebook-landing.md), then [ADR 0016](knowledge/decision-records/0016-terminal-velocity-scroll-film-landing.md)):
Was the 8-Beat scroll-scrubbed camera ride (0014). Retired. The active landing is the TERMINAL
VELOCITY **scroll-film** - one continuous shot scrolled as a playhead through 9 **scenes**. Use
scroll-film / playhead / scene, not Journey (and not the RIPBOOK Page/Rip either).
_Avoid_: reusing "Journey" for the new model; overloading Autopilot (the app's job-application run)

**Beat** (superseded - [ADR 0015](knowledge/decision-records/0015-ripbook-notebook-landing.md), then [ADR 0016](knowledge/decision-records/0016-terminal-velocity-scroll-film-landing.md)):
Was one of the 8 places the Journey's camera visited (0014). Retired. The TERMINAL VELOCITY unit
is a **scene** (one of 9); the intervening RIPBOOK **Page** is also retired.
_Avoid_: reusing "Beat" for a scene or a page

**Page** (superseded by [ADR 0016](knowledge/decision-records/0016-terminal-velocity-scroll-film-landing.md)):
Was one of the 9 RIPBOOK notebook pages. Retired with the notebook. The TERMINAL VELOCITY unit
is a **scene** in one continuous shot - see Scroll map. No pages, no per-page Exit.
_Avoid_: reusing Page for a TERMINAL VELOCITY scene; section / panel (those name the semantic-layer DOM)

**Exit** (superseded by [ADR 0016](knowledge/decision-records/0016-terminal-velocity-scroll-film-landing.md)):
Was the trailing animation that played a RIPBOOK Page out (a Rip, hinge-open, or sign/stamp).
Retired - the scroll-film has no per-page exits, only continuous camera motion.
_Avoid_: reusing Exit for TERMINAL VELOCITY scene transitions (there are no cuts)

**Rip** (superseded by [ADR 0016](knowledge/decision-records/0016-terminal-velocity-scroll-film-landing.md)):
Was the usual RIPBOOK Exit - a scrubbed tear/crumple/fold of a Page. Retired with the notebook;
TERMINAL VELOCITY has no rips.
_Avoid_: reusing Rip for any TERMINAL VELOCITY motion

**p-space** (superseded by [ADR 0016](knowledge/decision-records/0016-terminal-velocity-scroll-film-landing.md)):
Was RIPBOOK's page-local progress `p` (a Page's slice of the global scroll `t`). Retired.
TERMINAL VELOCITY drives everything off one **playhead** (0->100%), not a per-page remap.
_Avoid_: reusing `p`/`t` for the playhead; per-scene progress remaps (the film is one timeline)

**Desk pile** (superseded by [ADR 0016](knowledge/decision-records/0016-terminal-velocity-scroll-film-landing.md)):
Was RIPBOOK's stack of exited Pages serving as the progress odometer. Retired. TERMINAL VELOCITY
shows progress via the **depth gauge + timecode**.
_Avoid_: reusing Desk pile for any TERMINAL VELOCITY indicator

**Foley**:
The procedural sound effects synthesized in-app, spatialized to the cursor. Under TERMINAL
VELOCITY these are film-world sounds (paper snap, ripple, servo beep); the RIPBOOK set (rip,
crumple, scribble, stamp) is retired. Distinct from the Gibberish voice.
_Avoid_: sound assets / audio files (Foley is synthesized, not sampled)

**Gibberish voice**:
The voice synth that mutters as the protagonist "speaks" - non-lexical, silenced by the "mute the
guy" toggle. Carries over to TERMINAL VELOCITY (e.g. the poke-to-flail yelp with doppler).
_Avoid_: narration / TTS (it renders no real words)

**Passthrough files**:
The `landing/` files copied verbatim into the exported site by the postbuild
merge-passthrough script - source that ships unchanged.
_Avoid_: "static assets" (too generic; see the ADR for the merge mechanics)

**Line boil** (superseded by [ADR 0016](knowledge/decision-records/0016-terminal-velocity-scroll-film-landing.md)):
Was the shader-driven wobble of ink strokes (`uBoil`) that gave RIPBOOK its hand-drawn look.
Retired - TERMINAL VELOCITY is a PBR realistic film, no ink boil. The only "on twos" that
carries over is character animation stepped at ~12 fps against a smooth 60 fps camera.
_Avoid_: reusing Line boil / `uBoil` for any TERMINAL VELOCITY effect

## Domain — In-app help

**Help entry**:
One shipped question/answer pair of the help corpus — the `support.faq.*` translation keys,
assembled by `getSupportSections` (`apps/desktop/src/renderer/features/support/support-data.ts`).
The searchable Help & Support page lists them and the help chat answers from the ones retrieved
for a question; what the assistant may answer from is defined by the prompt builders in
[ADR-043](knowledge/decision-records/adr-043-help-chat-over-the-shipped-corpus.md), not here.
_Avoid_: "FAQ item", "doc", "article" (each implies prose the app does not have)

**Data glance**:
The read-only snapshot of the user's own counts and names the help assistant receives alongside
the entries. A prompt input, **not a data surface**: nothing is read back from it. Shape and limits:
`buildHelpDataGlance` (`packages/prompts/src/generate/help-chat/`).
_Avoid_: "context", "user data dump"

**Page list**:
The sidebar's pages, as the app's own shipped copy, given to the help assistant so an abstention can
name **where** a feature would live. Declared once as `SIDEBAR_NAV`
(`apps/desktop/src/renderer/components/layout/Sidebar/nav.ts`) and read by both the sidebar and the
help chat. Naming a page is not a claim about what is inside it.
_Avoid_: "app map", "screen list", "screen" (the app's own copy says **page**)

## Domain — Agent CLI surface

**Command**:
A `#[tauri::command]` Rust function. The set is exactly 1:1 with the `generate_handler!`
registration list in `shell/handler.rs` — that list is the **authoritative registry** of what the app can
do, and the only source a parity surface may derive from. Read the macro for current membership;
the agent-CLI policy table and its test are what stop anything being added without a declared
Effect class.
_Avoid_: "channel" (a different, incomplete set) / "endpoint" (there is no HTTP surface)

**Channel**:
A TypeScript-side `namespace:verb` string in `IPC_CHANNELS`, used by the renderer to call a
Command. **Not authoritative and not complete** — at least one namespace declares no channels at
all, and others declare far fewer than their contract has methods (compare any
`packages/shared/src/ipc/contracts/*.ts` contract interface against its `*_CHANNELS` const). A
surface derived from Channels silently cannot do things the UI can.
_Avoid_: treating the Channel list as "the API" — it is one renderer-side view of it

**Resource**:
A hand-written, allowlist-**projected** read surface of the agent CLI — the current set is
`extension_bridge::agent_read::RESOURCES`, the table `--help`/`schema` also derive from. A Resource
never returns a raw record: its response type cannot express the forbidden fields, nested types
included. The curated tier.
_Avoid_: "endpoint" / using Resource for anything that mutates / naming the members here — they
drift the moment the table does

**Verb**:
The token a caller types after `ajh-tauri agent`. A Verb resolves either to a Resource (curated
tier) or, via `call`, to a Command (generic tier). Verbs are derived from one table that also
generates `--help` and `schema`, so the three cannot disagree.
_Avoid_: using Verb and Command interchangeably — one is the CLI's word, the other is the app's

**Effect class**:
The declared blast radius of a Command in the policy table — Read, Reversible, Irreversible, or
NotExposed (with a stated reason). Declared, never inferred, and pessimistic by default: an
unclassified Command fails CI rather than defaulting to safe. The table must match the Command
registry exactly, which is [ADR-014](knowledge/decision-records/adr-014-cli-agent-shell-plugin-static-allowlist.md)'s
static-allowlist invariant applied to inbound dispatch.
_Avoid_: "permission" (nothing is granted per-caller; every caller is the user)

**Confirm proof**:
The value an Irreversible Command demands before it will run. It is deliberately **withheld from
the refusal** — the refusal names which Resource yields it, never the value — so satisfying it
requires a second call to a different Verb, and therefore requires having actually read the
record. This is the safety property that survives the absence of a dry-run.
_Avoid_: "confirmation prompt" (there is no interactive prompt; an autonomous caller cannot answer one)

**Extension read tier**:
The paired browser extension's access to the generic tier: only Commands whose Effect class
is Read, only while the **Autofill** opt-in is on (the same consent class that already lets the
user's own data reach the browser), and told apart from the CLI by its own caller class rather
than by widening the CLI's. Reversible and Irreversible Commands are refused in-band for this
caller; writes and billable AI reach the extension only through dedicated bridge verbs with
their own gates — Autofill for PII-out and the generic read tier, Auto-track for automatic
status writes, AI-assist for billable drafts — while a user-initiated import or a manual
saved→applied mark stays ungated as today.
_Avoid_: "permission" (nothing is granted per-caller — the caller class picks a tier, the
pairing proves the user), "extension agent" (the extension is a client of the user's own app,
not an autonomous caller — the **Confirm proof** ceremony is not offered to it)

**Document attach**:
The paired extension exporting a saved résumé or cover letter (rendered on the user's own device
by `extension_bridge::document_export`) and placing it into the page the user is on — a
`type=file` upload field for a résumé, or a text field the user picks for a cover letter
(`apps/extension/src/lib/attach-file.ts`). Rides the same **Autofill** opt-in as the rest of the
"user's own data to the browser" consent class. The extension verifies the file actually landed
(re-reads the field) rather than assuming, since some custom drag-and-drop widgets ignore a
programmatic assignment.
_Avoid_: "upload" (nothing crosses a network boundary — the file moves from the local desktop app
into the local page over the loopback bridge, then the browser's own DOM)

**On-page badge**:
The fixed, read-only pill the extension renders on the current page after a successful **Check-fit**
gesture, expanding on click to a mini card. Opt-in, default OFF; no form action, ever
(`apps/extension/src/lib/fit-badge.ts`, `apps/extension/src/lib/appearance.ts`). Shape, the
closed-shadow-root privacy boundary and its limits are owned by
[ADR 0009](knowledge/decision-records/0009-assisted-autofill.md)'s 2026-09-15 amendment.
_Avoid_: "overlay" as a synonym for this specifically (that word is reserved for
`renderSummaryOverlay`, the existing autofill fill-summary, a distinct surface)

**Results stamp**:
The small, read-only saved/applied marker the extension places next to each matched job-card link on
a results-listing page, after its own gesture. Opt-in, default OFF
(`apps/extension/src/lib/results-stamp.ts`, `apps/extension/src/lib/appearance.ts`). Verb, batching
and the closed-shadow-root privacy boundary are owned by
[ADR 0009](knowledge/decision-records/0009-assisted-autofill.md)'s 2026-09-15 amendment.
_Avoid_: conflating with the **On-page badge** (that carries the score/gaps for the CURRENT job;
this carries saved/applied only, for MANY cards on a listing page)

**Prep tab**:
The side panel's fourth tab, reading a job's existing per-job AI generations — company brief,
interview questions, salary answer — through the **Extension read tier**, at zero additional AI
spend (it is the user's own already-generated data, not fresh generation). Its two on-demand
drafts (company brief, salary answer) ride the existing billable `answer.assist` verb under the
separate AI-assist opt-in, never a new verb or spend bucket. "Prepare in the app" opens the
`ajh://prep?url=` deep link when nothing has been generated yet
(`apps/extension/src/prep/prep.ts`). See [ADR 0009](knowledge/decision-records/0009-assisted-autofill.md)'s
2026-09-16 amendment.
_Avoid_: "generate" as a synonym for what this tab does (it only reads existing generations and
drafts through the existing assist verb; interview-question generation itself stays in-app)

**Answer capture on submit**:
The nested, desktop-enforced switch ("also save the answers I typed") under **Auto-track** that
saves the answers a user filled into an application form at the moment a submit is detected —
capture runs synchronously in the page, before navigation, and is refused server-side unless this
opt-in (default OFF) is on. Its own consent class, distinct from auto-track's status write: the
trigger is a detected event rather than a click, and it writes page-derived answer TEXT rather than
flipping one status value, so it never shares auto-track's toggle. After an auto-save the user sees
a transparent notice of what was saved. See [ADR 0009](knowledge/decision-records/0009-assisted-autofill.md)'s
2026-09-16 amendment.
_Avoid_: conflating with the deliberate "Save my answers" popup action (that is a direct click,
ungated by this switch, and stays untouched)

## Domain — Packaged builds

**Flavour**:
A **container** around the same shipped `ajh-tauri` binary — not a build variant. There is no
compile-time flag and no second artifact, so which flavour is running is a **runtime** question,
and anything that must differ branches on that rather than on `cfg!`.
_Avoid_: "edition" / "build variant" / "build target" (each implies a second binary)

**Packaged build**:
Any distribution container where the app's updating, registration, or path publishing is owned by the
container or its manifest rather than by app code. Two flavours: **Microsoft Store (MSIX)** on Windows,
and **Snap** on Linux, each with its own detection function (`platform::msix::is_packaged()`,
`platform::snap::is_packaged()`). Summarized by the enum `PackageFlavour`
(see `apps/desktop/src-tauri/src/platform/mod.rs`) with the aggregator `platform::is_packaged_build()` covering both. The closed
set of behaviours each flavour differs on is enumerated in [ADR-049](knowledge/decision-records/adr-049-microsoft-store-msix-flavour.md);
`docs/DEPLOYMENT.md` § Snap Store / § Microsoft Store (MSIX) is the operational view of each.
_Avoid_: "Store version" (the version number is identical across flavours); "sandboxed build" (Snap
is sandboxed; MSIX has write virtualization deliberately disabled)
