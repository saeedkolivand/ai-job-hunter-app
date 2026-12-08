import { describe, expect, it } from 'vitest';

import type { GenerationMeta } from '@ajh/prompts/generate';

import { applyOutputLanguage, explicitOutputLanguage } from './outputLanguage';

const META: GenerationMeta = {
  candidateName: 'A',
  jobTitle: 'Dev',
  companyName: 'Co',
  resumeLanguage: 'English',
  jobAdLanguage: 'German',
  mismatch: true,
  targetLanguage: 'de',
  topRequirements: [],
};

describe('applyOutputLanguage', () => {
  it("'auto' keeps the job-ad target and returns the same meta object", () => {
    expect(applyOutputLanguage(META, 'auto')).toBe(META);
  });

  it('an explicit language overrides the target and recomputes mismatch', () => {
    const out = applyOutputLanguage(META, 'en');
    expect(out).toMatchObject({ targetLanguage: 'en', mismatch: false });
    // Choosing a third language still mismatches the English source résumé.
    expect(applyOutputLanguage(META, 'fr')).toMatchObject({ targetLanguage: 'fr', mismatch: true });
  });

  it("switching back to 'auto' restores the job-ad language", () => {
    const overridden = applyOutputLanguage(META, 'en');
    expect(applyOutputLanguage(overridden, 'auto')).toMatchObject({
      targetLanguage: 'de',
      mismatch: true,
    });
  });

  it("'auto' after an override restores the model's target when the ad language is unknown", () => {
    const unknownAd = { ...META, jobAdLanguage: 'unknown', targetLanguage: 'de' };
    const overridden = applyOutputLanguage(unknownAd, 'fr');
    expect(overridden.targetLanguage).toBe('fr');
    expect(applyOutputLanguage(overridden, 'auto')).toMatchObject({
      targetLanguage: 'de',
      mismatch: true,
    });
    // A second explicit switch keeps remembering the original automatic target.
    const again = applyOutputLanguage(overridden, 'en');
    expect(applyOutputLanguage(again, 'auto').targetLanguage).toBe('de');
  });

  it('treats an unknown stored value as auto', () => {
    expect(explicitOutputLanguage('xx')).toBeUndefined();
    expect(applyOutputLanguage(META, 'xx')).toBe(META);
  });
});
