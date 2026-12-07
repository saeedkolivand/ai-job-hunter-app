import { describe, expect, it } from 'vitest';

import { resolveTargetLanguage } from './resolveTargetLanguage';

const persisted = { targetLanguage: 'de', jobAdLanguage: 'de' };

describe('resolveTargetLanguage — explicit Output language', () => {
  it('wins over the persisted generation language and is confident', () => {
    expect(resolveTargetLanguage(persisted, 'Stellenbeschreibung auf Deutsch', 'en')).toEqual({
      language: 'en',
      confident: true,
    });
  });

  it("'auto', unknown and absent choices fall through to the persisted tier", () => {
    for (const choice of ['auto', 'xx', undefined]) {
      expect(resolveTargetLanguage(persisted, '', choice)).toEqual({
        language: 'de',
        confident: true,
      });
    }
  });

  it('is confident even when nothing else could resolve a language', () => {
    expect(resolveTargetLanguage(undefined, '', 'fr')).toEqual({ language: 'fr', confident: true });
  });
});
