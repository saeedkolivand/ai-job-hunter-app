/**
 * useTailorPipeline — the Output-language preference steers only the NEXT run;
 * metadata of an existing (saved) result stays tied to the run that produced it.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { usePreferencesStore } from '@/store/preferences-store';

import {
  detail,
  expectStartRequest,
  record,
  render,
  resetHarness,
  sessionBus,
} from './harness';

beforeEach(resetHarness);
afterEach(() => usePreferencesStore.getState().setOutputLanguage('auto'));

const withOutput = () => {
  sessionBus.detail = detail({ resumeText: 'RESUME' });
};
const GERMAN_RUN = record({ id: 'gen-1', targetLanguage: 'de', jobAdLanguage: 'de' });

describe('useTailorPipeline — Output language vs. existing output', () => {
  it('meta (export/preview/recheck) keeps the saved run language despite the preference', () => {
    withOutput();
    usePreferencesStore.getState().setOutputLanguage('en');
    const { result } = render({ jobDesc: '', latestGeneration: GERMAN_RUN });
    expect(result.current.meta?.targetLanguage).toBe('de');
  });

  it('applies the preference to the next run request', async () => {
    withOutput();
    usePreferencesStore.getState().setOutputLanguage('fr');
    const result = await expectStartRequest(
      { jobDesc: '', latestGeneration: GERMAN_RUN },
      { targetLanguage: 'fr' }
    );
    expect(result.current.meta?.targetLanguage).toBe('de');
  });
});

