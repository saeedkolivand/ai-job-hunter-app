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
