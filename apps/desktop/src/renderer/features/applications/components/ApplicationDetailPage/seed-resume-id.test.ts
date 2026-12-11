import { describe, expect, it } from 'vitest';

import { resolveSeedResumeId } from './application-job';

const known = new Set(['pick', 'base', 'fit', 'def']);
const all = { pick: 'pick', baseResumeId: 'base', bestFitId: 'fit', defaultId: 'def' };

describe('resolveSeedResumeId', () => {
  it.each([
    ['sticky pick wins', all, 'pick'],
    ['no pick -> the application base résumé', { ...all, pick: null }, 'base'],
    ['no pick/base -> best fit', { ...all, pick: null, baseResumeId: undefined }, 'fit'],
    ['nothing else -> default', { defaultId: 'def' }, 'def'],
    ['a deleted pick falls through to base', { ...all, pick: 'gone' }, 'base'],
    [
      'a deleted base falls through to best fit',
      { ...all, pick: null, baseResumeId: 'gone' },
      'fit',
    ],
    [
      'a deleted best fit falls through to default',
      { ...all, pick: null, baseResumeId: null, bestFitId: 'gone' },
      'def',
    ],
    ['no default and nothing known -> null', { pick: 'gone' }, null],
  ])('%s', (_name, input, expected) => {
    expect(resolveSeedResumeId({ ...input, knownIds: known })).toBe(expected);
  });
});

describe('resolveSeedResumeId (no URL)', () => {
  it('keeps the handed-off best fit when the job has no pick or base', () => {
    expect(resolveSeedResumeId({ bestFitId: 'fit', defaultId: 'def', knownIds: known })).toBe(
      'fit'
    );
  });
});
