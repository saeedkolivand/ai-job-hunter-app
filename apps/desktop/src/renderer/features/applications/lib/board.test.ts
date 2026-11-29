import { describe, expect, it } from 'vitest';

import { APPLICATION_STAGES } from '@ajh/shared';

import {
  BOARD_CLOSED_COLUMN,
  BOARD_CLOSED_STATUSES,
  BOARD_FUNNEL_STAGES,
  boardColumnOf,
  toApplicationView,
} from './board';

describe('board columns', () => {
  it('funnel + closed statuses cover every registry stage exactly once', () => {
    const all = [...BOARD_FUNNEL_STAGES.map((s) => s.id), ...BOARD_CLOSED_STATUSES].sort();
    expect(all).toEqual(APPLICATION_STAGES.map((s) => s.id).sort());
  });

  it('keeps registry order for the funnel', () => {
    const order = APPLICATION_STAGES.map((s) => s.id as string);
    const idx = BOARD_FUNNEL_STAGES.map((s) => order.indexOf(s.id));
    expect(idx).toEqual([...idx].sort((a, b) => a - b));
  });

  it('maps closed statuses to the closed column and others to themselves', () => {
    for (const s of BOARD_CLOSED_STATUSES) expect(boardColumnOf(s)).toBe(BOARD_CLOSED_COLUMN);
    expect(boardColumnOf('offer')).toBe('offer');
  });
});

describe('toApplicationView', () => {
  it('narrows unknown values to list', () => {
    expect(toApplicationView('board')).toBe('board');
    expect(toApplicationView('kanban')).toBe('list');
    expect(toApplicationView(undefined)).toBe('list');
  });
});
