import type { ScrapeProgressEvent } from '../../events/scrape.js';
import type {
  PostingsHybridSearchRequest,
  ScrapeBoardsRequest,
  ScrapeUrlRequest,
} from '../../schemas/index.js';
import type { JobPosting } from '../../types/index.js';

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

export interface ScrapeContract {
  /**
   * Start a manual multi-board search; resolves with the job id once the scrape is admitted.
   *
   * @agent Start a one-off search across job boards. Body `{"req": {...}}` (JSON Schema in `args[].schema`): required `boards` (board ids) and `queries` (1-5 titles; legacy `query` works); optional `locations` (0-5 `{location, countryCode?}`; max 12 pairs), `amount` (1-100 postings per board, default 25), `dateFilter`, `workTypes`, `replace`. It replies with a `jobId` straight away; results stream into the live postings cache, not into any autopilot. Use autopilot_create for a recurring search.
   */
  boards(req: ScrapeBoardsRequest): Promise<{ jobId: string }>;

  url(req: ScrapeUrlRequest): Promise<{ jobId: string }>;

  /**
   * Subscribe to live scrape progress (`scrape:progress`), a coarse
   * boards-done/total fraction (0..1) emitted after each board finishes.
   * Returns a sync unsubscribe. Event-only surface, so it has no request
   * channel in `SCRAPE_CHANNELS` (same shape as `autopilot.onStep`).
   */
  onProgress(handler: (event: ScrapeProgressEvent) => void): () => void;

  /** Resolve a single posting (incl. full description) from its URL. */
  resolveUrl(req: { url: string }): Promise<JobPosting | null>;

  /**
   * Write a freshly-resolved full description back into every store that can
   * carry a copy of this posting, addressed by `url` (not a board-synthetic
   * posting id — no reader outside the live cache can supply that): the live
   * postings cache AND every matching found-job row persisted by an
   * autopilot, so the match scorer reads the full text instead of the
   * truncated aggregator snippet wherever the posting was surfaced from.
   * Takes `{ url, description, resolved: { title, company, url, externalId? } }`
   * and resolves `'updated'`, `'noMatch'`, `'identityDrift'` or `'unverified'`.
   *
   * `resolved` is the identity of the posting the description came from. It is
   * asserted by the CALLER: the check protects honest flows from attaching
   * another advert's text and never authorizes releasing a hold (only
   * `autopilot.dismissIdentityReview` does). Each stored copy is checked
   * against it: a copy that describes a different advert (an aggregator url
   * that now redirects elsewhere) is NOT written — a found job gets an identity
   * review instead, and the live cache write is skipped. The description text
   * is otherwise stored verbatim.
   *
   * Statuses: `'updated'` — at least one store was written (a cache-only drift
   * can co-occur);
   * `'identityDrift'` — a stored copy no longer matches `resolved`, or is
   * already held (a held row keeps returning this until dismissed);
   * `'unverified'` — a stored copy exists but nothing was written and nothing
   * drifted (nothing comparable, or a drift the user already dismissed): keep
   * the stored text, do not treat the new text as verified; `'noMatch'` — no
   * stored row or cache entry exists at all.
   */
  updateDescription(req: {
    url: string;
    description: string;
    resolved: ResolvedPostingIdentity;
  }): Promise<UpdateDescriptionResult>;

  listPostings(): Promise<JobPosting[]>;

  /** Permanently wipe the entire cached postings list — no selector, no undo; interaction history is unaffected. */
  clearPostings(): Promise<void>;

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

  persistJob(req: { job: Record<string, unknown>; interactionType: string }): Promise<void>;

  /**
   * Delete a persisted interaction — the real "undo" for {@link persistJob},
   * e.g. reversing an accidental `dismissed` write. Keys on the SAME
   * `(jobId, interactionType)` pair `persistJob` writes under (the stored
   * `InteractionRecord.job_id`, not necessarily a cluster/UI key) — passing a
   * different `jobId` silently removes nothing. Returns `true` when a record
   * was removed, `false` when there was nothing to remove, so a caller can
   * tell "undone" apart from "there was nothing there".
   */
  removeInteraction(req: { jobId: string; interactionType: string }): Promise<boolean>;

  /**
   * Rank the live postings cache (or a caller-supplied eligible subset of
   * it) by lexical + optional dense relevance to a query — see
   * `commands::hybrid_search` (Rust) for the lexical/dense/fusion/rerank
   * pipeline. NOT abortable via the invoke promise itself: to supersede an
   * in-flight search, call `jobs.cancel(queryId)` with the SAME `queryId`
   * this request was sent with (hybrid search registers against the
   * app-wide `CancelRegistry` every job kind already cancels through —
   * there is no separate cancel channel here).
   */
  hybridSearch(req: PostingsHybridSearchRequest): Promise<HybridSearchResult>;
}

export const SCRAPE_CHANNELS = {
  boards: 'scrape:boards',
  url: 'scrape:url',
  resolveUrl: 'scrape:resolveUrl',
  updateDescription: 'scrape:updateDescription',
  listPostings: 'scrape:listPostings',
  persistJob: 'scrape:persistJob',
  removeInteraction: 'scrape:removeInteraction',
  clearPostings: 'scrape:clearPostings',
  listInteractions: 'scrape:listInteractions',
  hybridSearch: 'scrape:hybridSearch',
} as const;
