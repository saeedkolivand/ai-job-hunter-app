import { afterEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

import type { ReferralContact } from '@ajh/shared/ipc';

import { GEN, GenerationCard, referralRows } from './test-render';

const contact = (id: string, purpose: ReferralContact['purpose']): ReferralContact => ({
  id,
  jobUrl: GEN.jobUrl,
  companyName: 'Acme',
  personName: `Person ${id}`,
  recipientEmail: '',
  channel: 'email',
  status: 'draft',
  purpose,
  createdAt: 1,
  updatedAt: 1,
});

afterEach(() => {
  referralRows.current = [];
});

describe('GenerationCard — referral section', () => {
  it('lists only referral rows; Outreach rows for the same job never appear as referrals', () => {
    referralRows.current = [
      contact('a', 'referral'),
      contact('b', 'recruiter'),
      contact('c', 'thank_you'),
    ];
    render(<GenerationCard gen={GEN} />);
    fireEvent.click(screen.getByRole('button', { name: /Senior Engineer/ }));
    fireEvent.click(screen.getByRole('button', { name: /resumes\.generated\.referralTitle/ }));
    expect(screen.getByText('Person a')).toBeInTheDocument();
    expect(screen.queryByText('Person b')).toBeNull();
    expect(screen.queryByText('Person c')).toBeNull();
  });

  it('hides the section entirely when the job only has Outreach rows', () => {
    referralRows.current = [contact('b', 'follow_up')];
    render(<GenerationCard gen={GEN} />);
    fireEvent.click(screen.getByRole('button', { name: /Senior Engineer/ }));
    expect(screen.queryByRole('button', { name: /resumes\.generated\.referralTitle/ })).toBeNull();
  });
});
