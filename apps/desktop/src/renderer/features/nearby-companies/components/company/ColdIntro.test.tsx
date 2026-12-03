import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { TEST_IDS } from '@ajh/test-ids';

import { OVERVIEW, renderCompany } from './company-fixtures';

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => vi.fn(),
  useRouter: () => ({ navigate: vi.fn() }),
}));

describe('cold email from the company page', () => {
  it('offers Draft cold email on a contact with an email and opens the modal', async () => {
    const user = userEvent.setup();
    renderCompany({});
    await user.click(await screen.findByTestId(TEST_IDS.companies.draftColdEmail));
    expect(await screen.findByTestId(TEST_IDS.companies.coldIntroRecipient)).toHaveTextContent(
      'jobs@zeta.example'
    );
  });

  it('reopens a saved cold_intro row from the Outreach section', async () => {
    const user = userEvent.setup();
    const outreach = [
      { id: 'c1', name: 'Ada', role: 'CTO', status: 'draft', jobUrl: '', purpose: 'cold_intro' },
    ];
    renderCompany({
      'companyOverview.get': vi.fn().mockResolvedValue({ ...OVERVIEW, outreach }),
      'referrals.list': vi.fn().mockResolvedValue([
        {
          id: 'c1',
          jobUrl: '',
          companyName: 'Zeta Systems',
          personName: 'Ada',
          personRole: 'CTO',
          recipientEmail: 'ada@zeta.example',
          channel: 'email',
          status: 'draft',
          purpose: 'cold_intro',
          emailDraft: 'Subject: Hi\n\nBody',
          createdAt: 1,
          updatedAt: 1,
        },
      ]),
    });
    await user.click(await screen.findByRole('button', { name: /Open cold email: Ada/ }));
    expect(await screen.findByTestId(TEST_IDS.companies.coldIntroRecipient)).toHaveTextContent(
      'ada@zeta.example'
    );
    expect((await screen.findAllByText(/Body/)).length).toBeGreaterThan(0);
  });

  it('shows a retryable error when the referrals list fails to load', async () => {
    const outreach = [
      { id: 'c1', name: 'Ada', role: 'CTO', status: 'draft', jobUrl: '', purpose: 'cold_intro' },
    ];
    renderCompany({
      'companyOverview.get': vi.fn().mockResolvedValue({ ...OVERVIEW, outreach }),
      'referrals.list': vi.fn().mockRejectedValue(new Error('boom')),
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('Cold emails could not be loaded.');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeEnabled();
  });
});
