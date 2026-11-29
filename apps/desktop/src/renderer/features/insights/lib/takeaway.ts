import type { InsightsDimension, InsightsOutcomeGroup } from '@ajh/shared';

import { decidedOf, DIMENSIONS, UNKNOWN_KEY } from './insights';

// ponytail: noise floor above the backend's per-group minimum sample; smaller groups never headline.
export const TAKEAWAY_MIN_DECIDED = 10;
/** Smallest best-worst spread, in percentage points, worth calling out. */
const MIN_GAP_POINTS = 10;

/** A group whose positive-reply rate the UI is allowed to show (0..1). */
export interface RatedGroup {
  key: string;
  rate: number;
}

/** One comparable dimension: its rated groups, best first. */
export interface RankedDimension {
  dimension: InsightsDimension;
  groups: RatedGroup[];
  best: RatedGroup;
  worst: RatedGroup;
  /** `best.rate - worst.rate`. */
  gap: number;
  /** `best / worst` rounded to one decimal, or `null` when the worst group got no replies. */
  ratio: number | null;
}

/**
 * Dimensions worth comparing. `month` is time, not a choice the user can change, and
 * its totals already feed the headline. Unrecorded groups are not a real bucket to
 * compare against.
 */
const COMPARABLE = DIMENSIONS.filter((d) => d !== 'month');

/**
 * Rank dimensions by the spread between their best and worst group's positive-reply
 * rate, widest first. Only groups with a backend rate and at least
 * {@link TAKEAWAY_MIN_DECIDED} decided applications take part; a dimension needs two of
 * them, a best rate above zero and a spread of at least 10 points.
 */
export function rankDimensions(groups: readonly InsightsOutcomeGroup[]): RankedDimension[] {
  const ranked: RankedDimension[] = [];
  for (const dimension of COMPARABLE) {
    const rated: RatedGroup[] = groups
      .filter(
        (g) =>
          g.dimension === dimension &&
          g.key !== UNKNOWN_KEY &&
          g.rates !== null &&
          decidedOf(g.counts) >= TAKEAWAY_MIN_DECIDED
      )
      .map((g) => ({ key: g.key, rate: g.rates?.positiveReply ?? 0 }))
      .sort((a, b) => b.rate - a.rate || a.key.localeCompare(b.key));
    const best = rated[0];
    const worst = rated[rated.length - 1];
    if (!best || !worst || rated.length < 2) continue;
    if (best.rate <= 0 || Math.round((best.rate - worst.rate) * 100) < MIN_GAP_POINTS) continue;
    ranked.push({
      dimension,
      groups: rated,
      best,
      worst,
      gap: best.rate - worst.rate,
      ratio: worst.rate > 0 ? Math.round((best.rate / worst.rate) * 10) / 10 : null,
    });
  }
  // Array.prototype.sort is stable: equal gaps keep display order.
  return ranked.sort((a, b) => b.gap - a.gap);
}

/** The headline finding (widest spread) and the next ones for the summary cards. */
export function takeawayOf(groups: readonly InsightsOutcomeGroup[]): {
  takeaway: RankedDimension | null;
  rest: RankedDimension[];
} {
  const [takeaway, ...rest] = rankDimensions(groups);
  return { takeaway: takeaway ?? null, rest };
}
