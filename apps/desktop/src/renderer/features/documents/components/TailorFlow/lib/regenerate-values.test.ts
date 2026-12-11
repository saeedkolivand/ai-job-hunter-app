import { describe, expect, it } from 'vitest';

import { regenerateValues } from './regenerate-values';
import { buildTailorDefaults } from './tailor-state';

const values = { ...buildTailorDefaults('text', false, 'current-pick'), resume: 'text' };
const known = new Set(['run-base', 'current-pick']);

describe('regenerateValues', () => {
  it("reuses the run's base résumé, not the résumé the form holds now", () => {
    expect(regenerateValues(values, 'run-base', known).resumeDocId).toBe('run-base');
  });
  it('keeps the form when the run used pasted text (no base résumé)', () => {
    expect(regenerateValues(values, undefined, known)).toBe(values);
  });
  it('keeps the form when the run base résumé was deleted', () => {
    expect(regenerateValues(values, 'deleted', known)).toBe(values);
  });
});
