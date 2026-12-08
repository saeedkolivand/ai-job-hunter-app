// useGeneration — the remembered Output language overrides the extracted target (#1647).
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { generateCoverLetter, generateResume } from '@/lib/generate';
import { usePreferencesStore } from '@/store/preferences-store';

import { installGenerationMocks, runGeneration } from './useGeneration.test-support';

vi.mock('@/lib/generate', async () => (await import('./useGeneration.stubs')).generateMock());
vi.mock('@/lib/onboarding-mirror', () => ({
  clearOnboardingMirror: vi.fn(),
  markOnboardingComplete: vi.fn(),
}));

installGenerationMocks();

beforeEach(() => {
  usePreferencesStore.getState().setOutputLanguage('auto');
  usePreferencesStore.getState().setPageTarget(undefined);
});

describe('useGeneration — Output language', () => {
  it('applies the chosen language, recomputes mismatch, and persists it', async () => {
    usePreferencesStore.getState().setOutputLanguage('de');
    const { m } = await runGeneration('resume');

    // The test META is an English résumé for an English ad → forcing German now mismatches.
    expect(m.setMeta).toHaveBeenCalledWith(
      expect.objectContaining({ targetLanguage: 'de', mismatch: true })
    );
    expect(m.saveAiGeneration.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ targetLanguage: 'de', mismatch: true })
    );
  });

  it('hands the explicit language to the résumé and cover-letter generators', async () => {
    usePreferencesStore.getState().setOutputLanguage('de');
    await runGeneration('both');

    // Index 2 is the meta arg — the ORIGINAL (English) meta here would be a regression.
    const wanted = expect.objectContaining({ targetLanguage: 'de', mismatch: true });
    expect(vi.mocked(generateResume).mock.calls.at(-1)?.[2]).toEqual(wanted);
    expect(vi.mocked(generateCoverLetter).mock.calls.at(-1)?.[2]).toEqual(wanted);
  });

  it("'auto' keeps the extracted meta untouched", async () => {
    const { m } = await runGeneration('resume');

    expect(m.setMeta).not.toHaveBeenCalled();
    expect(m.saveAiGeneration.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ targetLanguage: 'en', mismatch: false })
    );
  });

  it('hands the remembered page target to the résumé generator (last arg)', async () => {
    usePreferencesStore.getState().setPageTarget(1);
    await runGeneration('resume');
    expect(vi.mocked(generateResume).mock.calls.at(-1)?.[9]).toBe(1);

    usePreferencesStore.getState().setPageTarget(undefined);
    await runGeneration('resume');
    expect(vi.mocked(generateResume).mock.calls.at(-1)?.[9]).toBeUndefined();
  });
});
