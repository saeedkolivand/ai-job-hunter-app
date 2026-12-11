/**
 * Cross-process shared types.
 * These types are SAFE to ship to the renderer (no Node/Electron internals).
 */

import type { z } from 'zod';

import type { BoardScrapeSummary } from '../ipc/contracts/boards.js';
import type { AiStreamChunkSchema, JobEventSchema, WorkTypeOption } from '../schemas/index.js';
import type { JobLanguages } from './job-languages.js';

export * from './application.js';
export * from './job-languages.js';

export type Locale = 'en' | 'de' | 'fr' | 'es' | 'it' | 'tr' | 'pt' | 'ru' | 'zh' | 'ja' | 'ko';

export type JobStatus =
  'queued' | 'running' | 'streaming' | 'completed' | 'failed' | 'cancelled' | 'retrying';

export type JobKind =
  | 'ai.generate'
  | 'ai.embed'
  | 'ai.pull_model'
  | 'document.import'
  | 'document.ocr'
  | 'document.chunk'
  | 'document.index'
  | 'scrape.board'
  | 'scrape.url'
  | 'persist.job'
  | 'match.resume'
  | 'autopilot.run';

export interface JobRecord<TPayload = unknown, TResult = unknown> {
  id: string;
  kind: JobKind;
  status: JobStatus;
  progress: number;
  payload: TPayload;
  result?: TResult;
  error?: string;
  retries: number;
  maxRetries: number;
  createdAt: number;
  updatedAt: number;
  startedAt?: number;
  finishedAt?: number;
}

export type JobEvent = z.infer<typeof JobEventSchema>;

export interface AiMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

/**
 * Structured `ai:stream` chunk. `error` is the terminal error frame; `thinking`
 * marks a reasoning/thinking block. Inferred from `AiStreamChunkSchema`.
 */
export type AiStreamChunk = z.infer<typeof AiStreamChunkSchema>;

export interface DocumentRecord {
  id: string;
  title: string;
  source: 'pdf' | 'docx' | 'txt' | 'image' | 'url';
  path?: string;
  language?: string;
  pages?: number;
  importedAt: number;
  isDefault?: boolean;
  /**
   * User-marked base résumé — one per role; its title names the role. When no
   * document is marked, the default document is the only base résumé.
   */
  isBase?: boolean;
}

/**
 * Ghost-job / trust signal computed for every scraped posting (backend,
 * always populated — never absent on a real posting). Flag-only: a low score
 * never removes a posting, it only badges it in the renderer.
 */
export interface JobTrustAssessment {
  score: number;
  level: 'high' | 'medium' | 'low';
  flags: Array<
    | 'missingApplyUrl'
    | 'invalidUrl'
    | 'suspiciousDomain'
    | 'companyDomainMismatch'
    | 'implausibleCompany'
    | 'descriptionUnavailable'
  >;
}

export interface JobPosting {
  id: string;
  externalId?: string;
  title: string;
  company: string;
  location?: string;
  url: string;
  source: string;
  description?: string;
  requirements?: string[];
  postedAt?: number;
  capturedAt: number;
  trust?: JobTrustAssessment;
  /**
   * Declared work arrangement, when the board's own payload states one — a
   * later phase attaches it via the Rust side's serde-flattened `extra` map,
   * so (like `trust`) this is hand-synced with the Rust `JobPosting`, not
   * Zod-derived. Absent means undeclared, not on-site — most boards (e.g.
   * Greenhouse, Personio) state nothing at all.
   */
  workType?: WorkTypeOption;
  /** Spoken-language requirements, attached at ingest (#1682). */
  languages?: JobLanguages;
  /** Derived per read: codes of the REQUIRED languages the user does not speak
   *  (`JobPreferences.speaksLanguages`). Present only when non-empty. The UI folds the row
   *  with "Requires <language>". */
  requiresLanguages?: string[];
  /** Board-specific metadata (salary, remote status, etc.) */
  [key: string]: unknown;
}

export interface JobInteraction {
  jobId: string;
  title: string;
  company: string;
  url: string;
  source: string;
  location?: string;
  interactionType: 'viewed' | 'opened' | 'applied' | 'bookmarked' | 'dismissed';
  timestamp: number;
}

/**
 * Verdict on ONE hard constraint (a non-negotiable), reported alongside the
 * relevance score and never folded into it. Four values, because "we cannot
 * tell" is never a pass:
 *
 * - `met` — positive evidence on BOTH sides, and they agree. Read it strictly:
 *   it is a claim about the **stored setting** named by `id`, and nothing more.
 *   For `preferredLocation` the true sentence is "your preferred location
 *   matches this posting" — correct for any posting, whichever search produced
 *   it. "Matches where you're looking" is NOT supported: postings persist from
 *   every past search and the app keeps no record of which search returned
 *   which row, so a stale setting would make that sentence false. Nor does it
 *   mean the candidate can legally or practically work there.
 * - `notMet` — positive evidence on BOTH sides, and they conflict. The only
 *   knock-out. **No shipped constraint produces it today** (see `constraints`
 *   on {@link MatchScore}); it is the slot a constraint with real two-sided
 *   evidence will use.
 * - `unknown` — no verdict was reachable: the posting says nothing, or what is
 *   known cannot settle the question.
 * - `noPreference` — the candidate has expressed nothing, so it cannot be
 *   evaluated at all. Distinct from `unknown`: the user can fix this one.
 *
 * Advisory only. Nothing filters, sorts or gates on it — a wrong knock-out
 * tells the user not to bother applying, which costs far more than a wrong
 * relevance number.
 */
export type ConstraintStatus = 'met' | 'notMet' | 'unknown' | 'noPreference';

/** One constraint's verdict plus the evidence on each side that produced it. */
export interface ConstraintCheck {
  /**
   * Stable machine id — the renderer localizes the label off this. Today the
   * only value is `'preferredLocation'`, named for the setting it reads rather
   * than for the subject it is about: it is deliberately NOT `'location'`,
   * which would license a sentence about where the candidate can work.
   */
  id: string;
  status: ConstraintStatus;
  /** What the posting states about this constraint, verbatim. Absent when it states nothing. */
  posting?: string;
  /**
   * What the candidate has stored about it, verbatim. Absent when they set
   * nothing. For `preferredLocation` this is their stated **preference** (the
   * free-text "Preferred Location" setting, which personalizes search), not an
   * address, not a mobility limit, and not the location of whatever search
   * returned this posting. Render it as the setting it is — showing it beside
   * `posting` is what lets a user notice their own setting is stale.
   */
  candidate?: string;
}

/**
 * Whether a check is an actual knock-out — the ONLY safe way to branch on
 * `status`.
 *
 * `ConstraintStatus` is deliberately not boolean-collapsible: `status !== 'met'`
 * quietly turns both "we could not tell" states into an accusation, which is the
 * exact failure this whole channel exists to avoid. Use this, and render
 * `unknown` / `noPreference` as what they are.
 */
export function isKnockOut(check: ConstraintCheck): boolean {
  return check.status === 'notMet';
}

/** One base résumé's combined match score against a job. */
export interface ResumeScoreEntry {
  resumeId: string;
  resumeTitle: string;
  /** Combined 0-100 score (the same number the Jobs page shows for that résumé). */
  score: number;
}

/**
 * The base résumé that stands for a job: a valid sticky pick if there is one,
 * else the highest-scoring base résumé (ties go to the default résumé, then the
 * oldest). `perResume` lists every base résumé's score, in base-set order.
 */
export interface ResumeBestFit extends ResumeScoreEntry {
  /** `true` when a sticky per-job pick decided the winner, `false` when the score did. */
  picked: boolean;
  perResume: ResumeScoreEntry[];
}

export interface MatchScore {
  resumeId: string;
  jobId: string;
  ats: number;
  semantic: number;
  combined: number;
  gaps: string[];
  recommendations: string[];
  explanation?: string;
  /** Guidance framing: this score is our estimate, not the employer's verdict. */
  guidance?: string;
  /**
   * Hard-constraint pass — reported as its own field so it can never contaminate
   * the score above.
   *
   * Only `preferredLocation` ships today, and only as `met` / `unknown` /
   * `noPreference`.
   *
   * There is no `notMet` anywhere in the app: the candidate side is a
   * search-personalization setting rather than a mobility statement, and a
   * failed place-name match is absence of evidence rather than evidence of
   * conflict. `met` survives the same facts only because of what it asserts — a
   * match against the stored SETTING, which stays true whichever search
   * produced the row — so render it as that and never as "matches your search".
   *
   * `met` takes the strict reading in return: the posting is remote, or every
   * place token the user typed appears as a whole token of the posting's
   * location. A partial overlap ("San Francisco" against a "San Diego" posting)
   * reads `unknown`.
   *
   * Work authorization, employment type and salary have no candidate-side data
   * in this app at all. See `commands/match_resume/constraints.rs` for the full
   * reasoning.
   */
  constraints?: { checks: ConstraintCheck[] };
  /** Which kernel actually produced `combined`: `'combined'` only when a real
   *  embedding comparison ran (semantic scoring on AND an embedding pair was
   *  available); `'keyword'` for every degrade case (scoring disabled, an
   *  embed that failed, a provider offline, or the daily ceiling refusing the
   *  round-trip) — `combined` then equals `ats`, and `semantic` is a `0.0`
   *  placeholder, not a measurement. Purely additive on the wire (see
   *  `commands/match_resume/score.rs`'s `SCORE_SOURCE_COMBINED`/`SCORE_SOURCE_KEYWORD`), so
   *  undefined on a result cached before this field existed — treat that the
   *  same as `'keyword'`, never as `'combined'`. */
  scoreSource?: 'keyword' | 'combined';
}

/** One résumé bullet, ranked by the job vocabulary it carries. */
export interface TrimCandidate {
  /** The bullet's markdown-stripped text, as the reader sees it. */
  text: string;
  /** Readable (unstemmed) job keywords this line carries — may be empty. */
  hits: string[];
  score: number;
}

/**
 * Advisory trim ranking for one résumé/posting pair. `lines` is ordered
 * weakest-first (ties longest-first), so the top entries are the cheapest to
 * cut. Empty when the posting has no extractable keywords.
 */
export interface TrimSuggestions {
  /** Customary résumé length for the export market, in pages. */
  maxPages: number;
  lines: TrimCandidate[];
}

export interface RuntimeHealth {
  /**
   * The LOCAL Ollama daemon probe — `scope: 'localOllama'` labels it as
   * exactly that, not the app's configured generation provider (which may be
   * a cloud provider entirely unrelated to whether Ollama is reachable). See
   * {@link RuntimeHealth.activeProvider} for what generation actually uses.
   */
  ai: { ready: boolean; model?: string; memoryMB?: number; scope: 'localOllama' };
  /**
   * The app's actually-configured generation provider/model — the same
   * lookup `ai.getActiveConfig` uses, so the two can never disagree. Both
   * fields are `null` when unseeded or when the config store is unavailable.
   */
  activeProvider: { provider: string | null; model: string | null };
  /**
   * CLI-agent availability, keyed by provider id (e.g. `'claude-code'`).
   * `detected` = the agent's binary is installed; `version` is its reported
   * version when known. Populated by looping the backend CLI-agent registry.
   */
  cliAgents?: Record<string, { detected: boolean; version?: string | null }>;
  data: { ready: boolean; sqlite: boolean; vector: boolean };
  workers: { active: number; idle: number; max: number };
}

/** Timing for each major phase of bootstrap(). All durations in milliseconds. */
export interface BootMetrics {
  /** Absolute timestamp (Date.now()) when bootstrap() was called. */
  startedAt: number;
  phases: {
    /** Time to create EventBus, JobQueue, RuntimeManager, StateCoordinator. */
    coreInit: number;
    /** Time for createBoardSessions(). */
    boardSessions: number;
    /** Time for runtimes.start('data') — SQLite open. */
    dataRuntime: number;
    /** Time to register all job handlers. */
    jobHandlers: number;
    /** Time to evaluate refreshScheduler(). */
    scheduler: number;
  };
  /** Total bootstrap() duration. */
  totalMs: number;
}

/** Snapshot of process-level resource usage from app.getAppMetrics(). */
export interface ProcessMetric {
  pid: number;
  type: string;
  cpuUsage: { percentCPUUsage: number; idleWakeupsPerSecond: number };
  memory: { workingSetSize: number; peakWorkingSetSize: number };
}

/** Full metrics snapshot exposed via system.getMetrics IPC. */
export interface AppMetrics {
  boot: BootMetrics | null;
  /** Time from app.whenReady() to first BrowserWindow visible (ms). */
  startupMs: number | null;
  jobQueue: { running: number; pending: number; concurrency: number };
  processes: ProcessMetric[];
  /** Timestamp of this snapshot (Date.now()). */
  snapshotAt: number;
}

/**
 * Resolved performance configuration pushed to the Rust shell via
 * `system.setPerformanceMode`. This is the IPC boundary shape: the renderer
 * resolves the active mode (preset or custom profile) into concrete backend
 * numbers and sends them so the shell never needs to know about presets.
 *
 * Tier→number mapping (owned by the renderer's `resolveBackendConfig`):
 *   concurrency:   low→1,  balanced→2,    high→4
 *   keepAliveSecs: low→0,  balanced→300,  high→1800
 *   cacheTtlSecs:  low→86400, balanced→604800, high→null (no expiry)
 *   cacheMaxRows:  low→250,   balanced→2000,   high→null (unbounded)
 */
export interface PerformanceBackendConfig {
  /** The mode string (`low-memory` | `balanced` | `performance` | `custom`) — for logging / e2e. */
  mode: string;
  /** JobQueue concurrency (parallel workers). */
  concurrency: number;
  /** AiRuntime idle model keep-alive, in seconds (0 = unload immediately). */
  keepAliveSecs: number;
  /** Cache entry TTL in seconds; `null` = no expiry (generous). */
  cacheTtlSecs: number | null;
  /** Max cached rows; `null` = unbounded (generous). */
  cacheMaxRows: number | null;
}

/** Identifies which boards support credential-based authentication. */
export const AUTH_CAPABLE_BOARDS = ['linkedin', 'indeed', 'xing', 'glassdoor'] as const;
export type AuthCapableBoard = (typeof AUTH_CAPABLE_BOARDS)[number];

export type AutopilotStatus = 'active' | 'paused' | 'archived';
export type AutopilotSchedule = 'manual' | 'hourly' | 'daily' | 'twice_daily';

/** Outcome of an autopilot's most recent run.
 *  - `completedWithErrors` — the run finished and at least one board returned
 *    results, but at least one other board errored or kept only a partial
 *    (`truncated`) harvest. See `lastRunSummaries` for the per-board detail.
 *  - `failed` — zero boards succeeded (all errored or were skipped).
 *  - `interrupted` — reconciled at startup from a run left running when the app
 *    closed/crashed mid-run. */
export type AutopilotRunStatus =
  'inProgress' | 'completed' | 'completedWithErrors' | 'failed' | 'interrupted';

/** Autopilot job-discovery agent — persisted entity. Finds & ranks matching
 *  jobs on a schedule and notifies you; you apply with the tailoring assistant. */
export interface Autopilot {
  _id: string;
  name: string;
  status: AutopilotStatus;
  target: {
    boards: string[];
    /** Job titles (1-5); each title x location pair is its own search. */
    queries: string[];
    /** Locations (0-5; empty = no location), each with its own market code. */
    locations: { location: string; countryCode?: string }[];
    workTypes?: WorkTypeOption[];
    pages: number;
    dateFilter?: string;
    /**
     * Watched-companies-only mode (ADR-030 §e): when true, a run resolves the
     * user's currently-starred discovered companies at run time instead of the
     * curated seed. Additive + optional so pre-ADR-030 records read unchanged.
     */
    watchedCompaniesOnly?: boolean;
  };
  filter: {
    minMatchScore: number;
    keywords?: string[];
    excludeKeywords?: string[];
  };
  schedule: 'manual' | 'hourly' | 'daily' | 'twice_daily';
  /** Local clock hour (0–23) a recurring schedule fires at. Used by
   *  daily/twice_daily; ignored by hourly. Defaults to 9 (09:00) when absent. */
  scheduleHour?: number;
  /** Local clock minute (0–59) a recurring schedule fires at. Used by
   *  daily/twice_daily and as the "minute past the hour" for hourly. Defaults
   *  to 0 when absent. */
  scheduleMinute?: number;
  resumeText?: string;
  /** Optional base cover letter — the reusable starting point the apply
   *  assistant tailors per found job. */
  coverLetter?: string;
  /** Opt-in (Phase 4): attach a short AI-reasoned note to the top matches of each
   *  scheduled run. Read-only enrichment; defaults false. */
  assistant?: boolean;
  /** Provider/model/base-URL snapshot for the headless AI-notes call — the
   *  scheduler has no renderer to resolve the active provider from, so the one
   *  chosen at opt-in time is persisted. Absent → notes are skipped. */
  assistantProvider?: string;
  assistantModel?: string;
  assistantBaseUrl?: string;
  totalFound: number;
  /** Legacy and always `0`: the run path never counts it (#1171). Per-job applied state is `AutopilotFoundJob.applied`. */
  totalApplied: number;
  /** Jobs surfaced by the most recent run. */
  foundJobs?: AutopilotFoundJob[];
  /** Outcome of the most recent run — drives the live/failed/interrupted
   *  badge. Absent until the first run. */
  runStatus?: AutopilotRunStatus;
  /** Per-board outcome of the most recent run (board · count · error/skipped/
   *  truncated). Persisted so the UI can explain a zero/partial result *after*
   *  the run, not just live. Absent/empty for records written before this field
   *  existed, or a run where no board reported a problem. */
  lastRunSummaries?: BoardScrapeSummary[];
  lastRunAt?: number;
  createdAt: number;
  updatedAt: number;
}

/** A job posting surfaced by an autopilot run. */
/** Deterministic fit of a candidate against an ad (#1446), never inferred from the keyword score.
 *  `explicitGap` = an unmet must-have; `unknown` = nothing recognisable to check, no usable résumé,
 *  or a must-have the résumé cannot confirm; `stretch` = only an unmet preference; else `supportedFit`. */
export type AutopilotFitCategory = 'supportedFit' | 'stretch' | 'explicitGap' | 'unknown';

/** Structured fit stored beside an AI note. All fields absent on a job with no note. */
export interface AutopilotNoteFit {
  /** Must-haves the résumé evidences at a lower level than the ad demands. */
  mandatoryGaps?: string[];
  /** Must-haves the résumé cannot confirm either way (unknown, not a gap). */
  toVerify?: string[];
  fitCategory?: AutopilotFitCategory;
  /** The résumé or the job description changed since the note was written (or the note predates
   *  its version stamp), so the note and fit may be out of date. Derived on read. */
  notesStale?: boolean;
}

export interface AutopilotFoundJob extends AutopilotNoteFit {
  title: string;
  company: string;
  url: string;
  location?: string;
  /** Board id the posting was scraped from (its JobPosting.source). Lets the apply
   *  flow record accurate per-job provenance for multi-board autopilots. */
  board?: string;
  /** Full job description — used to pre-fill a tailored generation. */
  description?: string;
  /** Scraped salary range (Adzuna only, today) — grounds the salary application
   *  answer before it falls back to a web lookup. Absent when the board didn't
   *  report salary. */
  salaryMin?: number;
  salaryMax?: number;
  /** ISO-4217 currency for `salaryMin`/`salaryMax`. */
  salaryCurrency?: string;
  /** Match score (0–100) when the posting passed ranking. */
  score?: number;
  /** The `score` was computed over a TRUNCATED snippet (an aggregator/Adzuna
   *  description, which the detail pane re-scores against full text), so it may
   *  diverge from that full-text score — the renderer marks such scores as
   *  provisional. Absent/false for full-text boards and for unscored jobs. */
  scoreProvisional?: boolean;
  /** WHICH kernel produced `score`: `'keyword'` = the embedding-free keyword
   *  prefilter (the default, and what every pre-existing record holds);
   *  `'combined'` = the Jobs-page semantic+ATS kernel, set only when the user
   *  has semantic scoring on AND that job's re-rank succeeded. Per job, so a
   *  posting whose embed failed reads `'keyword'` even in a re-ranked run.
   *  Drives the metric label + the band's score thresholds (ADR-020 addendum). */
  scoreSource?: 'keyword' | 'combined';
  foundAt: number;
  /** The posting's publish-or-last-updated date (epoch ms), as reported by
   *  the board, copied from the source at find-time — distinct from
   *  `foundAt` (when WE scraped it). Most boards report a genuine
   *  creation/publish date; a few (Jooble, Comeet, the Bundesagentur für
   *  Arbeit) only expose an "updated"/"current" timestamp upstream, so this
   *  can read as more recent than the posting's true original publish date
   *  for those. Absent when the board exposes no date field at all, or on a
   *  record written before this field existed. */
  postedAt?: number;
  /** First surfaced in the most recent run — drives the "New" badge. */
  isNew?: boolean;
  /** The user's tracked Application for this job is past `saved` (derived from
   *  its Application status, not from having generated documents). Drives the
   *  "Applied" badge. */
  applied?: boolean;
  /** Ghost-job trust signal, computed at find-time. Absent only on a run
   *  recorded before this field existed. */
  trust?: JobTrustAssessment;
  /** Short AI-reasoned note (why it fits the résumé + one tailoring tip),
   *  generated for the top matches when the autopilot has AI notes enabled.
   *  Absent for jobs not annotated. Read-only — never applied or submitted. */
  assistantNotes?: string;
  /** Cross-board cluster id (the canonical member's key), recomputed at every
   *  run (ADR-029). Absent only on a record not yet re-clustered. Opaque — the
   *  renderer groups by it and echoes member keys back to `dedup.markNotDuplicate`. */
  clusterId?: string;
  /** Whether this job is its cluster's canonical (displayed) member. Absent →
   *  treat as `true` (a standalone/legacy row is its own canonical). */
  clusterCanonical?: boolean;
  /** Every member of this job's cluster, so the renderer can group + split. */
  clusterMembers?: Array<{ key: string; board?: string; url: string }>;
  /** Whether the posting's company is a recruiting/staffing agency (ADR-029 §i). */
  isAgency?: boolean;
  /** Set when this posting's url resolved to a DIFFERENT advert than this row
   *  describes (issue #1445). The row keeps its old content and score, leaves
   *  Best Matches, and Apply stays disabled until the user dismisses the review
   *  (`autopilot.dismissIdentityReview`). Absent = no review pending. */
  identityReview?: AutopilotIdentityReview;
  /** Advisory ghost-job signals from the local posting history, computed at the
   *  run that last saw this posting. Never used to filter or hide a posting.
   *  Absent on a record written before this field existed, or when the history
   *  could not be written. */
  ghostSignals?: AutopilotGhostSignals;
  /** Last verified availability of THIS url (#1444), separate from the match score. Absent =
   *  never checked (read as `unknown`). Not shared with a repost under another url. */
  availability?: AutopilotAvailability;
  /** Epoch ms of the check behind `availability`. */
  availabilityCheckedAt?: number;
  /** Evidence category behind `availability`. */
  availabilitySource?: AutopilotAvailabilitySource;
  /** Spoken-language requirements (#1682). Absent on a record written before the field. */
  languages?: JobLanguages;
  /** Derived per read, never stored: codes of the REQUIRED languages the user does not speak.
   *  Absent = not flagged (or the filter is off). Flagged jobs never reach Best Matches. */
  requiresLanguages?: string[];
}

/** Whether a posting still takes applications, as last verified. `closed`/`removed` are only
 *  ever set on affirmative evidence; a blocked or failed check is `unknown`. */
export type AutopilotAvailability = 'open' | 'closed' | 'removed' | 'unknown';

/** Result of `autopilot.checkAvailability`. */
export interface AutopilotAvailabilityCheck {
  availability: AutopilotAvailability;
  source: AutopilotAvailabilitySource;
  /** Epoch ms the check ran. */
  checkedAt: number;
}

/** Sanitized evidence category behind an availability verdict (never page text). */
export type AutopilotAvailabilitySource =
  'ok' | 'http_gone' | 'closed_marker' | 'blocked' | 'error';

/** Ghost-job signals for one posting, keyed in the history by normalized
 *  company + title (not url), so a repost under a new url still matches. */
export interface AutopilotGhostSignals {
  /** When this company + title was first seen by a scrape (epoch ms). */
  firstSeenAt: number;
  /** Whole days from `firstSeenAt` to the scrape that produced these signals. */
  openDays: number;
  /** Times the posting disappeared from scrapes for about a week or more and then came back. */
  repostCount: number;
  /** `openDays` reached the open-long threshold. */
  openLong: boolean;
  /** `repostCount` reached the reposted threshold. */
  reposted: boolean;
}

/** What a found job's url resolved to when it no longer matched the stored advert. */
export interface AutopilotIdentityReview {
  resolvedTitle: string;
  resolvedCompany: string;
  resolvedUrl: string;
  resolvedExternalId?: string;
  /** When the drift was detected (epoch ms). */
  detectedAt: number;
}

/** Result record for a single autopilot run. */
export interface AutopilotRun {
  autopilotId: string;
  jobId: string;
  startedAt: number;
  finishedAt?: number;
  found: number;
  matched: number;
  applied: number;
  skipped: number;
  errors: string[];
}

/**
 * A route the renderer navigates to when a notification is actioned. Mirrors the
 * Rust `NotificationRoute` (camelCase serde). `to` is an app route path; `search`
 * is an optional query-param map. Open-typed for zero-change extensibility.
 */
export interface NotificationRoute {
  to: string;
  search?: Record<string, unknown>;
}

/**
 * Payload of `notifications:open`. Mirrors the Rust `NotificationOpen`.
 *
 * `route` is present only when the signal came from clicking a specific OS
 * banner — then the renderer navigates THERE instead of just opening the inbox.
 * A tray click (or any generic "show me my notifications") carries no route.
 */
export interface NotificationOpen {
  route?: NotificationRoute;
}

/**
 * A persisted notification record. Hand-written to EXACTLY match the Rust
 * `AppNotification` camelCase serialization (`createdAt`, optional `route`).
 * `kind` is an OPEN string (e.g. `autopilot.new_jobs`, `import.result`) so new
 * notification kinds need no codebase change.
 */
export interface AppNotification {
  id: string;
  kind: string;
  title: string;
  body: string;
  /** Epoch millis. */
  createdAt: number;
  read: boolean;
  route?: NotificationRoute;
}

/**
 * The payload of a `notifications:toast` event — an in-app toast for a
 * just-pushed notification while the window was focused. Mirrors the Rust
 * `push_and_notify` emit (camelCase): the new record's `title`, `body`, and
 * optional `route` (so the toast's "View" can navigate). NOT persisted — the
 * full record is already in the inbox via `onChanged`.
 */
export interface NotificationToast {
  title: string;
  body: string;
  route?: NotificationRoute;
}
