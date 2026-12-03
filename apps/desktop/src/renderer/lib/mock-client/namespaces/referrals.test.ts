import { describe, expect, it } from 'vitest';

import { createMockReferrals } from './referrals';

describe('mock referrals.upsert', () => {
  it('keeps the stored purpose on an update that omits it, and defaults a new row to referral', async () => {
    const api = createMockReferrals();
    const created = await api.upsert({ personName: 'Rita', purpose: 'recruiter' });
    const updated = await api.upsert({ id: created.id, personName: 'Rita', status: 'sent' });
    expect(updated.purpose).toBe('recruiter');
    expect((await api.upsert({ personName: 'Bob' })).purpose).toBe('referral');
  });

  it('keeps the stored recipientEmail when an update omits it or sends an empty one', async () => {
    const api = createMockReferrals();
    const created = await api.upsert({ personName: 'Ada', recipientEmail: 'ada@zeta.example' });
    const omitted = await api.upsert({ id: created.id, personName: 'Ada' });
    const empty = await api.upsert({ id: created.id, personName: 'Ada', recipientEmail: '' });
    expect(omitted.recipientEmail).toBe('ada@zeta.example');
    expect(empty.recipientEmail).toBe('ada@zeta.example');
  });
});
