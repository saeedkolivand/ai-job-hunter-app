import { within } from '@testing-library/react';

import type {
  InsightsOutcomeCounts,
  InsightsOutcomeGroup,
  InsightsOutcomesReport,
} from '@ajh/shared';

export const counts = (c: Partial<InsightsOutcomeCounts>): InsightsOutcomeCounts => ({
  positiveReply: 0,
  rejected: 0,
  noReply: 0,
  pending: 0,
  ...c,
});

export const group = (
  dimension: InsightsOutcomeGroup['dimension'],
  key: string,
  c: InsightsOutcomeCounts,
  positiveRate: number | null
): InsightsOutcomeGroup => ({
  dimension,
  key,
  counts: c,
  rates:
    positiveRate === null
      ? null
      : { positiveReply: positiveRate, rejected: 0, noReply: 1 - positiveRate },
});

export const report = (over: Partial<InsightsOutcomesReport> = {}): InsightsOutcomesReport => ({
  groups: [
    group(
      'board',
      'adzuna',
      counts({ positiveReply: 2, rejected: 2, noReply: 4, pending: 1 }),
      0.25
    ),
    group('board', 'remoteok', counts({ positiveReply: 1, noReply: 1 }), null),
    group('tailored', 'tailored', counts({ positiveReply: 3, noReply: 3 }), 0.5),
    group(
      'month',
      '2026-10',
      counts({ positiveReply: 3, rejected: 2, noReply: 5, pending: 1 }),
      0.3
    ),
  ],
  nudge: null,
  skillGaps: { sample: 0, resumeMissing: false, enoughData: false, gaps: [] },
  generatedAt: 0,
  ...over,
});

/** The listitem row of `label` inside `section`; throws (so the test fails loudly) when absent. */
export const rowOf = (section: HTMLElement, label: string): HTMLElement => {
  const row = within(section)
    .getAllByRole('listitem')
    .find((li) => within(li).queryByText(label) !== null);
  if (!row) throw new Error(`no row labelled ${label}`);
  return row;
};
