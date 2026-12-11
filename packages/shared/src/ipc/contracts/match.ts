import type {
  JobResumePickSetRequest,
  MatchBestFitRequest,
  MatchResumeRequest,
  MatchTextRequest,
  ResumeTrimSuggestionsRequest,
} from '../../schemas/index.js';
import type { MatchScore, ResumeBestFit, TrimSuggestions } from '../../types/index.js';

export interface MatchContract {
  /**
   * Score one résumé against one job. The single scoring path: the jobs list
   * asks for a score per row as that row renders, rather than running one pass
   * over everything (the one-shot `match_resume_batch` command was removed —
   * it had no consumers).
   *
   * Keyword-only by default. Semantic (embedding) scoring is opt-in per
   * request via `semanticScoringEnabled`; omitting it means keyword-only, not
   * "provider decides".
   */
  resume(req: MatchResumeRequest): Promise<MatchScore>;
  /**
   * Score one résumé against arbitrary job-ad TEXT — for a caller with a
   * `jobDesc: string` in hand but no `PostingsCache` id (e.g. the Score tab in
   * `JobAdView`, whose `TailorFlow` parent receives an `Application` /
   * `AutopilotFoundJob`, neither of which carries one). Routes through the
   * SAME shared kernel `resume()` does, over the SAME pre-processed text (the
   * Rust command strips markdown before scoring, exactly as `resume()` does
   * for a cached posting) — not a second scorer. `semanticScoringEnabled`
   * mirrors `resume()`'s field of the same name (an omitted flag defaults to
   * keyword-only, matching the app-wide `semanticScoring` preference), so
   * `scoreSource` can be `'combined'` here too once the caller opts in. One
   * axis still legitimately diverges from `resume()`: this call never has a
   * title or requirements to compose in, only the description `JobAdView`
   * holds. Content-addressed on the pre-processed job text (plus the semantic
   * flag), so repeated opens of the same posting under the same preference
   * reuse that cached score.
   */
  text(req: MatchTextRequest): Promise<MatchScore>;
  trimSuggestions(req: ResumeTrimSuggestionsRequest): Promise<TrimSuggestions>;

  /**
   * Resolve which base résumé stands for one cached posting: score it against
   * every base résumé through the same kernel (and `match_scores` cache) as
   * {@link MatchContract.resume}, so a repeat call is free. A valid sticky pick
   * for `jobUrl` wins; otherwise the highest score, ties to the default résumé,
   * then the oldest. Rejects when the posting is no longer cached or the library
   * is empty. Keyword-only unless `semanticScoringEnabled` is true.
   */
  bestFit(req: MatchBestFitRequest): Promise<ResumeBestFit>;

  /**
   * The sticky résumé pick for a job, or `null` when there is none — or when the
   * stored pick no longer names a base résumé (unmarked or deleted), which falls
   * back to best fit. `jobUrl` is canonicalised, so tracking-param variants share
   * one pick.
   */
  getPick(jobUrl: string): Promise<string | null>;

  /**
   * Stick a base résumé for a job (replacing any earlier pick). Rejects when
   * `resumeId` is not a base résumé or `jobUrl` is blank.
   */
  setPick(req: JobResumePickSetRequest): Promise<void>;

  /** Forget the sticky pick for a job, returning it to best fit. A missing pick is not an error. */
  clearPick(jobUrl: string): Promise<void>;
}

export const MATCH_CHANNELS = {
  resume: 'match:resume',
  text: 'match:text',
  trimSuggestions: 'match:trimSuggestions',
  bestFit: 'match:bestFit',
  getPick: 'match:getPick',
  setPick: 'match:setPick',
  clearPick: 'match:clearPick',
} as const;
