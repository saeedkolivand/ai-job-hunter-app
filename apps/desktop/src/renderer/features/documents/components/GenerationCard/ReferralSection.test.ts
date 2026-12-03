import { describe, expect, it, vi } from 'vitest';
import { act, waitFor } from '@testing-library/react';

import type { ReferralContact } from '@ajh/shared/ipc';

import { createMockClient, renderHookWithClient } from '@/test-support';

import { useReferralActions } from './ReferralSection';

vi.mock('@ajh/ui', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useNotification: () => ({ success: vi.fn() }),
}));

describe('useReferralActions.markReferralSent', () => {
  it('re-sends the purpose so an Outreach row is not demoted to a referral', async () => {
    const contact: ReferralContact = {
      id: 'r1',
      jobUrl: 'https://example.com/job/1',
      companyName: 'Acme',
      personName: 'Alice',
      recipientEmail: '',
      channel: 'email',
      status: 'draft',
      purpose: 'follow_up',
      createdAt: 1000,
      updatedAt: 1000,
    };
    const upsert = vi.fn().mockResolvedValue({ ...contact, status: 'sent' });
    const client = createMockClient({ 'referrals.upsert': upsert });

    const { result } = renderHookWithClient(() => useReferralActions(), { client });
    act(() => result.current.markReferralSent(contact));

    await waitFor(() => expect(upsert).toHaveBeenCalledTimes(1));
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'r1', status: 'sent', purpose: 'follow_up' })
    );
  });
});
