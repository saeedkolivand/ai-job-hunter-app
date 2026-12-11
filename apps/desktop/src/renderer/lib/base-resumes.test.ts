import { describe, expect, it } from 'vitest';

import { baseResumeIds } from './base-resumes';

const doc = (_id: string, isBase = false, isDefault = false, createdAt = 0) => ({
  _id,
  isBase,
  isDefault,
  createdAt,
});

describe('baseResumeIds', () => {
  it('is the marked résumés when any are marked', () => {
    expect(baseResumeIds([doc('a', true), doc('b', false, true), doc('c', true)])).toEqual(
      new Set(['a', 'c'])
    );
  });
  it('is the default résumé alone when none is marked', () => {
    expect(baseResumeIds([doc('a'), doc('b', false, true)])).toEqual(new Set(['b']));
  });
  it('falls back to the newest résumé when none is marked or default', () => {
    expect(
      baseResumeIds([
        doc('a', false, false, 1),
        doc('b', false, false, 9),
        doc('c', false, false, 5),
      ])
    ).toEqual(new Set(['b']));
  });
  it('is empty with no documents', () => {
    expect(baseResumeIds([])).toEqual(new Set());
  });
});
