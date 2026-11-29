import { describe, expect, it } from 'vitest';

import { DETAIL_TABS, normalizeDetailTab } from './detail-tabs';

describe('normalizeDetailTab', () => {
  it('opens on Overview first', () => {
    expect(DETAIL_TABS[0]).toBe('overview');
  });

  it.each(DETAIL_TABS)('keeps the current tab %s', (tab) => {
    expect(normalizeDetailTab(tab)).toBe(tab);
  });

  it.each([
    ['email', 'reach'],
    ['interview', 'prepare'],
    ['brief', 'prepare'],
    ['timeline', 'overview'],
  ])('maps the legacy value %s to %s', (legacy, current) => {
    expect(normalizeDetailTab(legacy)).toBe(current);
  });

  it.each(['', 'GARBAGE', 'toString', '__proto__', 42, null, undefined])(
    'returns undefined for %s so the page falls back to Overview',
    (raw) => {
      expect(normalizeDetailTab(raw)).toBeUndefined();
    }
  );
});
