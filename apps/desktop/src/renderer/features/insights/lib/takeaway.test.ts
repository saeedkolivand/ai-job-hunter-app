import { describe, expect, it } from 'vitest';

import type { InsightsDimension, InsightsOutcomeGroup } from '@ajh/shared';

import { rankDimensions, TAKEAWAY_MIN_DECIDED, takeawayOf } from './takeaway';

const g = (
  dimension: InsightsDimension,
  key: string,
  rate: number | null,
  decided = TAKEAWAY_MIN_DECIDED
): InsightsOutcomeGroup => ({
  dimension,
  key,
  counts: { positiveReply: 0, rejected: 0, noReply: decided, pending: 0 },
  rates: rate === null ? null : { positiveReply: rate, rejected: 0, noReply: 1 - rate },
});

describe('rankDimensions', () => {
  it('orders dimensions by the best-worst gap, widest first', () => {
    const ranked = rankDimensions([
      g('board', 'a', 0.3),
      g('board', 'b', 0.2),
      g('tailored', 'tailored', 0.5),
      g('tailored', 'untailored', 0.1),
    ]);
    expect(ranked.map((r) => r.dimension)).toEqual(['tailored', 'board']);
    expect(ranked[0]?.best.key).toBe('tailored');
    expect(ranked[0]?.worst.key).toBe('untailored');
    expect(ranked[0]?.groups.map((x) => x.key)).toEqual(['tailored', 'untailored']);
  });

  it('ignores groups with a null rate', () => {
    const ranked = rankDimensions([
      g('board', 'a', 0.4),
      g('board', 'b', null),
      g('board', 'c', 0.2),
    ]);
    expect(ranked).toHaveLength(1);
    expect(ranked[0]?.groups.map((x) => x.key)).toEqual(['a', 'c']);
  });

  it('excludes a dimension with a single rated group', () => {
    expect(rankDimensions([g('board', 'a', 0.4), g('board', 'b', null)])).toEqual([]);
  });

  it('never compares against an unrecorded group or the month dimension', () => {
    expect(rankDimensions([g('board', 'a', 0.4), g('board', 'unknown', 0)])).toEqual([]);
    expect(rankDimensions([g('month', '2026-09', 0.5), g('month', '2026-10', 0.1)])).toEqual([]);
  });

  it('gives a null ratio when the worst group got no replies', () => {
    const [r] = rankDimensions([g('board', 'a', 0.4), g('board', 'b', 0)]);
    expect(r?.ratio).toBeNull();
    expect(r?.gap).toBeCloseTo(0.4);
  });

  it('keeps the ratio unrounded so 1.47 stays under the 1.5x copy threshold', () => {
    const [r] = rankDimensions([g('board', 'a', 0.44), g('board', 'b', 0.3)]);
    expect(r?.ratio).toBeCloseTo(1.4667, 3);
    expect(r?.ratio).toBeLessThan(1.5);
  });
});

describe('rankDimensions noise rules', () => {
  it('skips an all-zero or all-equal dimension', () => {
    expect(rankDimensions([g('board', 'a', 0), g('board', 'b', 0)])).toEqual([]);
    expect(rankDimensions([g('board', 'a', 0.3), g('board', 'b', 0.3)])).toEqual([]);
  });

  it('skips a spread under 10 points but keeps exactly 10', () => {
    expect(rankDimensions([g('board', 'a', 0.35), g('board', 'b', 0.3)])).toEqual([]);
    expect(rankDimensions([g('board', 'a', 0.3), g('board', 'b', 0.2)])).toHaveLength(1);
  });

  it('keeps a modest ratio (1.2) so the UI can use plain copy', () => {
    const [r] = rankDimensions([g('board', 'a', 0.6), g('board', 'b', 0.5)]);
    expect(r?.ratio).toBeCloseTo(1.2);
  });

  it('excludes groups under the decided floor', () => {
    const small = TAKEAWAY_MIN_DECIDED - 1;
    expect(rankDimensions([g('board', 'a', 0.6), g('board', 'b', 0.1, small)])).toEqual([]);
    const [r] = rankDimensions([
      g('board', 'a', 0.6),
      g('board', 'b', 0.1, small),
      g('board', 'c', 0.3),
    ]);
    expect(r?.groups.map((x) => x.key)).toEqual(['a', 'c']);
  });

  it('ranks worst 0 with best above 0 and gives no ratio', () => {
    const [r] = rankDimensions([g('board', 'a', 0.2), g('board', 'b', 0)]);
    expect(r?.ratio).toBeNull();
    expect(r?.worst.rate).toBe(0);
  });
});

describe('takeawayOf', () => {
  it('returns no takeaway when nothing is comparable', () => {
    expect(takeawayOf([g('board', 'a', 0.4)])).toEqual({ takeaway: null, rest: [] });
    expect(takeawayOf([])).toEqual({ takeaway: null, rest: [] });
  });

  it('splits the top dimension from the rest', () => {
    const { takeaway, rest } = takeawayOf([
      g('board', 'a', 0.3),
      g('board', 'b', 0.2),
      g('tailored', 'tailored', 0.5),
      g('tailored', 'untailored', 0.1),
    ]);
    expect(takeaway?.dimension).toBe('tailored');
    expect(rest.map((r) => r.dimension)).toEqual(['board']);
  });
});
