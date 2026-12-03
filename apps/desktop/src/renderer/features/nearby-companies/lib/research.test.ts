import { describe, expect, it } from 'vitest';

import type { ResearchWarning } from '@ajh/shared';

import { researchHints } from './research';

const w = (code: ResearchWarning['code'], source?: string): ResearchWarning => ({ code, source });

describe('researchHints', () => {
  it.each([
    ['pageFailed', 'acme.example/about', 'site'],
    ['robotsDisallowed', 'acme.example/team', 'site'],
    ['robotsUnreadable', 'acme.example/team', 'site'],
    ['portNotAllowed', 'acme.example:22', 'site'],
    ['timeBudget', undefined, 'site'],
    ['ambiguousMatch', undefined, 'wikidata'],
    ['sourceFailed', 'Wikidata', 'wikidata'],
    ['sourceTimedOut', 'GDELT', 'news'],
    ['rateLimited', 'GitHub', 'github'],
    ['sourceFailed', 'greenhouse', 'jobBoard'],
    ['sourceTimedOut', 'job board', 'jobBoard'],
    ['briefFailed', undefined, 'brief'],
    ['briefTimedOut', undefined, 'brief'],
    ['fitFailed', undefined, 'fit'],
    ['fitTimedOut', undefined, 'fit'],
  ] as const)('%s (%s) is reported under %s', (code, source, area) => {
    expect(researchHints([w(code, source)], true).failed).toEqual([area]);
  });

  it('de-duplicates areas and never leaks raw sources', () => {
    const hints = researchHints(
      [w('pageFailed', 'a.example/x'), w('robotsDisallowed', 'a.example/y'), w('timeBudget')],
      true
    );
    expect(hints.failed).toEqual(['site']);
  });

  it('keeps the provider and résumé codes out of the failure list', () => {
    const hints = researchHints([w('briefNoProvider'), w('fitNoProvider'), w('fitNoResume')], true);
    expect(hints).toEqual({ noProvider: true, noResume: true, failed: [] });
  });

  it('only reports a missing résumé next to a brief', () => {
    expect(researchHints([w('fitNoResume')], false).noResume).toBe(false);
    expect(researchHints([w('fitNoResume')], true).noResume).toBe(true);
  });
});
