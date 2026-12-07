import { MAX_SEARCH_QUERIES } from '@ajh/shared';

/**
 * The titles a submit would send: the committed chips plus the typed-but-not-entered
 * text, so a single-title user who never presses Enter still searches what they typed.
 * Blanks, duplicates (case-insensitive) and anything past the cap are dropped.
 */
export function withPendingTitle(queries: string[], draft: string): string[] {
  const pending = draft.trim();
  const dup = queries.some((q) => q.toLowerCase() === pending.toLowerCase());
  return !pending || dup || queries.length >= MAX_SEARCH_QUERIES ? queries : [...queries, pending];
}
