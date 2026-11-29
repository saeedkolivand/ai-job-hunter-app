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
});
