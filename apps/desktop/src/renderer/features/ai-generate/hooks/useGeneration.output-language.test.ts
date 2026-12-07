// useGeneration — the remembered Output language overrides the extracted target (#1647).
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { usePreferencesStore } from '@/store/preferences-store';

import { installGenerationMocks, runGeneration } from './useGeneration.test-support';

vi.mock('@/lib/generate', async () => (await import('./useGeneration.stubs')).generateMock());
vi.mock('@/lib/onboarding-mirror', () => ({
  clearOnboardingMirror: vi.fn(),
  markOnboardingComplete: vi.fn(),
}));

installGenerationMocks();

beforeEach(() => usePreferencesStore.getState().setOutputLanguage('auto'));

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

  it("'auto' keeps the extracted meta untouched", async () => {
    const { m } = await runGeneration('resume');

    expect(m.setMeta).not.toHaveBeenCalled();
    expect(m.saveAiGeneration.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ targetLanguage: 'en', mismatch: false })
    );
  });
});
