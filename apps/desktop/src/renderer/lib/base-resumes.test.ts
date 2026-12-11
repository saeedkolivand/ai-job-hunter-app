import { describe, expect, it } from 'vitest';

import { baseResumeIds } from './base-resumes';

const doc = (_id: string, isBase = false, isDefault = false) => ({ _id, isBase, isDefault });

describe('baseResumeIds', () => {
  it('is the marked résumés when any are marked', () => {
    expect(baseResumeIds([doc('a', true), doc('b', false, true), doc('c', true)])).toEqual(
      new Set(['a', 'c'])
    );
  });
  it('is the default résumé alone when none is marked', () => {
    expect(baseResumeIds([doc('a'), doc('b', false, true)])).toEqual(new Set(['b']));
  });
  it('is empty with no documents', () => {
    expect(baseResumeIds([])).toEqual(new Set());
  });
});
