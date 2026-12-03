/** A saved draft (reopened cold intro) never replaces another identity's unsaved draft. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

import { type OutreachPurpose, useOutreachDraftStore } from '@/store/session-store';

import { resetOutreachMocks } from './modal.test-support';
import { useOutreachDraft } from './useOutreachDraft';

vi.mock('@/lib/generate', async () => (await import('./modal.test-support')).generateModule);
vi.mock('@ajh/translations', () => ({ useTranslation: () => ({ t: (k: string) => k }) }));

const BASE = {
  jobUrl: 'cold:7:ada@zeta.example',
  purpose: 'cold_intro' as OutreachPurpose,
  personName: 'Ada',
  personRole: '',
  notes: '',
  companyName: 'Zeta',
  jobTitle: '',
  resume: 'Jane Doe\nEngineer with 8 years experience.',
  channel: 'email' as const,
  model: 'llama3',
  canUse: true,
  seedDraft: 'Saved cold body',
};

beforeEach(resetOutreachMocks);

describe('useOutreachDraft seedDraft', () => {
  it("shows the saved draft without overwriting another job's unsaved draft", () => {
    useOutreachDraftStore.getState().setOutreachDraft({
      jobUrl: 'https://a.example/job',
      personName: 'Rita',
      draft: 'Unsaved draft for job A',
    });
    const { result } = renderHook(() => useOutreachDraft(BASE));
    expect(result.current.draft).toBe('Saved cold body');
    const slot = useOutreachDraftStore.getState().outreachDraft;
    expect(slot.jobUrl).toBe('https://a.example/job');
    expect(slot.draft).toBe('Unsaved draft for job A');
  });

  it('seeds the slot when it is empty', () => {
    renderHook(() => useOutreachDraft(BASE));
    const slot = useOutreachDraftStore.getState().outreachDraft;
    expect(slot).toMatchObject({ jobUrl: BASE.jobUrl, draft: 'Saved cold body' });
  });
});
