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

export interface InsightsContract {
  /**
   * Outcome of every application the user sent, grouped by board, tailored vs
   * not, cover letter vs none, target language, month and export template, plus
   * the volume nudge when it fires and the skill gaps (keywords recurring in rejected or
   * ghosted ads that the default résumé lacks). The outcome groups never count withdrawn or
   * saved applications, and count pending ones but keep them out of every rate.
   * The nudge measures sending volume, so its window counts every application sent
   * in it, a later-withdrawn one included.
   */
  outcomes(): Promise<InsightsOutcomesReport>;
}

export const INSIGHTS_CHANNELS = {
  outcomes: 'insights:outcomes',
} as const;
