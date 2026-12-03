/**
 * Pieces shared by the referral and outreach prompt builders: the honesty
 * contract spine, the connection-note cap and the hard-cap clause. Not part of
 * the package barrel (`referral/index.ts` re-exports only `referral.ts`).
 */

import { neutralizeFenceTag } from '../emphasis/index.js';

/** LinkedIn's connection-request note hard limit, in characters. */
export const CONNECTION_NOTE_LIMIT = 300;

// Hard cap on the echoed draft itself so a huge paste can't blow a small model's
// context (the draft is reproduced verbatim into the prompt). Generous enough for
// any realistic referral email/message.
export const MAX_DRAFT_CHARS = 4000;

// Hard cap on the user instruction, which is interpolated verbatim into the prompt.
// Instructions are short directives ("make it warmer", "fix grammar"), so a tight
// bound keeps an over-long (or pasted) instruction from blowing provider context
// budgets / spiking cost. Trim first, then truncate.
export const MAX_INSTRUCTION_CHARS = 1000;

/** Cap on a scraped single-line field (company / job title) interpolated into a prompt. */
export const MAX_SCRAPED_FIELD_CHARS = 200;

/** A scraped one-line field: every whitespace run (newlines, \v, \f, U+2028/9) collapsed to spaces, trimmed, bounded. Plain input is unchanged. */
export function cleanScrapedField(value: string): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, MAX_SCRAPED_FIELD_CHARS);
}

/**
 * The effective body cap: a connection note can never exceed LinkedIn's cap,
 * whatever the caller passes; other formats take the caller's cap unchanged.
 */
export function connectionNoteLimit(format: string, charLimit?: number): number | undefined {
  return format === 'connection_note'
    ? Math.min(charLimit ?? CONNECTION_NOTE_LIMIT, CONNECTION_NOTE_LIMIT)
    : charLimit;
}

/** The résumé body with any forged `<candidate_resume>` tag defused so it cannot close the fence. */
export function fenceResumeBody(body: string): string {
  return neutralizeFenceTag(body, 'candidate_resume');
}

const COLD_CLOSING = 'If nothing genuine is shared, keep it a polite cold outreach.';

/**
 * The shared honesty + tone spine for every person-to-person variant. A real
 * person reaching out to another real person, so the same no-fabrication
 * contract used for résumé / cover-letter generation applies. Rules 1, 2, 5 and
 * 6 are fixed; the ask (3) and tone (4) rules are the caller's.
 */
export function buildContract(
  askRule: string,
  toneRule: string,
  rule2Closing: string = COLD_CLOSING,
  /** Output language name; replaces the default "same language as the résumé" rule. */
  languageName?: string
): string {
  return `ABSOLUTE RULES (never break these):
1. Every factual claim about the candidate MUST be traceable to <candidate_resume>. NEVER invent skills, employers, titles, metrics, dates, projects, or a shared history with the recipient.
2. Do NOT claim the candidate and the recipient already know each other, worked together, or share a connection unless that is explicitly stated. ${rule2Closing}
3. ${askRule}
4. ${toneRule}
5. ${languageName ? `Write in ${languageName}.` : 'Write in the same language as the résumé.'}
6. Output the message ONLY. No preamble, no commentary, no surrounding quotation marks, no labels other than the email's "Subject:" line when the format is email.`;
}

/** The connection-note hard-cap clause, shared by generate + improve user prompts. */
export function hardCapClause(limit?: number): string {
  return `\n\nHARD CONSTRAINT: the entire note MUST be ${limit} characters or fewer. Count characters and stay under the limit. A note over ${limit} characters will be rejected.`;
}
