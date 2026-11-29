import { beforeEach, describe, expect, it } from 'vitest';

import { OUTREACH_DRAFT_DEFAULTS, useOutreachDraftStore } from '@/store/session-store';

import { seedFollowUpOutreach } from './seed-follow-up';

const slice = () => useOutreachDraftStore.getState().outreachDraft;

beforeEach(() => useOutreachDraftStore.getState().resetOutreachDraft());

describe('seedFollowUpOutreach (real store)', () => {
  it('seeds the follow-up purpose on a fresh slice', () => {
    seedFollowUpOutreach('https://b.example/job');

    expect(slice()).toEqual({
      ...OUTREACH_DRAFT_DEFAULTS,
      jobUrl: 'https://b.example/job',
      purpose: 'follow_up',
    });
  });

  it("replaces another job's draft whole: recipient, draft and channel do not carry over", () => {
    useOutreachDraftStore.getState().setOutreachDraft({
      jobUrl: 'https://a.example/job',
      purpose: 'thank_you',
      personName: 'Rita Recruiter',
      personRole: 'Talent lead',
      channel: 'linkedin_message',
      draft: 'Dear Rita, thanks for…',
      error: 'old error',
    });

    seedFollowUpOutreach('https://b.example/job');

    expect(slice()).toEqual({
      ...OUTREACH_DRAFT_DEFAULTS,
      jobUrl: 'https://b.example/job',
      purpose: 'follow_up',
    });
  });

  it('leaves a draft already held for the SAME job untouched', () => {
    useOutreachDraftStore.getState().setOutreachDraft({
      jobUrl: 'https://b.example/job',
      purpose: 'recruiter',
      personName: 'Bob',
      draft: 'my draft',
    });
    const before = slice();

    seedFollowUpOutreach('https://b.example/job');

    expect(slice()).toEqual(before);
  });

  it("does not clobber another job's run that is still generating", () => {
    useOutreachDraftStore.getState().setOutreachDraft({
      jobUrl: 'https://a.example/job',
      personName: 'Rita',
      generating: true,
    });
    const before = slice();

    seedFollowUpOutreach('https://b.example/job');

    expect(slice()).toEqual(before);
  });
});
