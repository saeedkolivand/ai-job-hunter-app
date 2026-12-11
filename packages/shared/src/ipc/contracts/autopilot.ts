import type { AutopilotCreate, AutopilotUpdate } from '../../schemas/index.js';
import type {
  Autopilot,
  AutopilotAvailability,
  AutopilotAvailabilityCheck,
  AutopilotAvailabilitySource,
  AutopilotGhostSignals,
  AutopilotNoteFit,
  AutopilotRunStatus,
  JobTrustAssessment,
} from '../../types/index.js';

/**
 * Job-discovery agent: saved searches that run on a schedule, then rank and
 * surface the matching jobs. It never submits anything — auto-apply was
 * removed, so a stored cover letter is a reusable starting point for the apply
 * assistant, and the opt-in `assistant` notes are read-only enrichment. The
 * user tailors and applies by hand.
 */
export interface AutopilotContract {
  /**
   * Every autopilot.
   *
   * @agent Every autopilot as a summary: `foundJobs` is replaced by `foundJobsTotal` (page the postings with the found-jobs resource); `coverLetter` is omitted; per-board outcomes of the last run are in `lastRunSummaries`. autopilot_get returns one full record.
   */
  list(): Promise<Autopilot[]>;

  get(req: { autopilotId: string }): Promise<Autopilot | null>;

  /**
   * Resolves with the saved record; `warning` is set when the library has no base résumé (agent/MCP callers read it; the wizard shows a localized notice).
   *
   * @agent Create a scheduled job-search autopilot. Body `{"req": {...}}` (JSON Schema in `args[].schema`): required `name`, `target` ({boards[], queries[] (1-5), optional locations[] ({location, countryCode?}, 0-5), workTypes/pages/dateFilter}; legacy query/location/countryCode work), `filter` ({minMatchScore 0-100, optional keywords/excludeKeywords}) and `schedule` (manual|hourly|daily|twice_daily); `scheduleHour`/`scheduleMinute` set the clock time. Runs score every base résumé in the library and keep each job's best fit (`baseResumeTitle` on a found job); there is no per-autopilot résumé text, and the reply carries a `warning` when the library has no base résumé. `dateFilter` outside its allowed values is refused. The reply is the saved record plus the optional `warning`.
   */
  create(req: AutopilotCreate): Promise<Autopilot & { warning?: string }>;

  /**
   * Same reply as `create`, including the optional `warning`.
   *
   * @agent Patch an autopilot. Body `{"autopilotId": "<id>", "req": {...}}`; `req` takes any subset of the create fields plus `status` (active|paused|archived). Omitted fields keep their stored value; there is no way to clear one back to unset. `target` and `filter` are replaced whole, not merged: send every field you want to keep, because an omitted `target.pages` or `filter.minMatchScore` inside a supplied object resets to its default (2 and 0). `assistant: false` also drops the stored provider, model and base URL. An unknown id resolves to `null`.
   */
  update(
    req: { autopilotId: string } & AutopilotUpdate
  ): Promise<(Autopilot & { warning?: string }) | null>;

  /** Permanently delete this autopilot and stop its scheduled runs — the found-jobs history it built goes with it. */
  remove(req: { autopilotId: string }): Promise<void>;

  /**
   * Run an autopilot now. The backend command *resolves* (does not reject) with
   * an `{ error }` payload on a scrape failure or unknown id, so callers MUST
   * inspect `error` — a resolved value is not proof of success. `jobId` is
   * present on every non-error outcome (success / cancel).
   *
   * `status` mirrors the outcome persisted on the record (`completed` /
   * `completedWithErrors` / `failed`) on a run that reached the record site, so
   * a caller can tell a run that found real jobs from one where every board
   * failed WITHOUT re-fetching the record. Absent on the early `{ error }` and
   * `{ cancelled }` outcomes.
   *
   * `skipped: 'already-running'` is the concurrent-run guard's early return: a
   * double-invoke of the SAME autopilot (a scheduler retry racing a fresh
   * occurrence, or two manual triggers) is de-duplicated rather than run twice.
   * No `jobId`/`error`/`status` accompanies it — no run happened for this call.
   */
  run(req: { autopilotId: string }): Promise<{
    jobId?: string;
    error?: string;
    status?: AutopilotRunStatus;
    skipped?: 'already-running';
  }>;

  pause(req: { autopilotId: string }): Promise<void>;

  resume(req: { autopilotId: string }): Promise<void>;

  onStep(handler: (event: AutopilotStepEvent) => void): () => void;

  /** Fired by the shell (tray "New jobs" click or a validated deep link) to
   *  focus an autopilot's found-jobs panel. An empty `autopilotId` is a pure
   *  "refresh the list" signal (e.g. after a tray Pause-All) with no navigation. */
  onFocus(handler: (event: AutopilotFocusEvent) => void): () => void;

  /** Atomically take + clear the autopilot-focus intent buffered by the shell.
   *  A cold-start `ajh://autopilot/<id>` deep link fires the `autopilot:focus`
   *  emit during Rust setup, before the renderer's `useAutopilotFocusNavigation`
   *  listener attaches, so the event is lost; the shell buffers the id and the
   *  renderer pulls it once its JS loop is live (on mount + on the emitted
   *  event). The IPC response is reliable where the event was not. Resolves to
   *  the buffered `autopilotId`, or `null` when nothing is buffered (the common
   *  case — only set by a cold-start deep link). Mirrors `menu.takePending`. */
  takePendingFocus(): Promise<string | null>;

  /**
   * The current top-scoring matches across every non-archived autopilot,
   * recomputed at query time (nothing about this list is persisted). The
   * population is every found job belonging to an `active` or `paused`
   * autopilot — an archived one contributes nothing, but pausing an autopilot
   * only stops it scraping, so its past finds still compete here. Jobs the
   * same posting was found by are merged into one row (`sources`), and a row
   * only appears when its best score clears its own score-kernel's "High"
   * tier cut (`MATCH_TIER_CUTS`) — an unscored job never qualifies. `matches`
   * is capped at a fixed size as a payload guard only; `total` is the
   * qualifying count before that cap, so `total > matches.length` signals
   * truncation the caller may want to communicate (e.g. "and N more").
   */
  bestMatches(): Promise<AutopilotBestMatchesResult>;

  /**
   * Release a found job held for identity review (issue #1445): its url
   * resolved to a different advert than the one stored, so the row kept its old
   * content and left Best Matches. Dismissing clears the hold and remembers that
   * exact drift so it does not re-flag on the next refresh (a different drift
   * does). `autopilotId` names the row the user acted on; every other copy of
   * `url`, in any autopilot, is released too, but only when it holds the SAME
   * drift (a different, unseen drift stays held). Dismissal never writes the
   * other advert onto the row: it only stops the flag and re-enables Apply.
   * Resolves `true` when a review was dismissed, `false` when none matched.
   */
  dismissIdentityReview(req: { autopilotId: string; url: string }): Promise<boolean>;

  /**
   * Verify on demand whether the posting at `url` still accepts applications (#1444) and
   * persist the verdict on every found job at that exact url (a repost under another url is a
   * different row and is untouched). One guarded fetch through the shared scrape budget; no
   * queue, no background crawl, nothing deleted. A login wall, captcha, 403/429, timeout or
   * network failure resolves `unknown`, never `closed`. Rows verified `closed`/`removed` leave
   * Best Matches.
   */
  checkAvailability(req: { url: string }): Promise<AutopilotAvailabilityCheck>;
}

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

export const AUTOPILOT_CHANNELS = {
  list: 'autopilot:list',
  get: 'autopilot:get',
  create: 'autopilot:create',
  update: 'autopilot:update',
  remove: 'autopilot:remove',
  run: 'autopilot:run',
  pause: 'autopilot:pause',
  resume: 'autopilot:resume',
  bestMatches: 'autopilot:bestMatches',
  dismissIdentityReview: 'autopilot:dismissIdentityReview',
  checkAvailability: 'autopilot:checkAvailability',
} as const;
