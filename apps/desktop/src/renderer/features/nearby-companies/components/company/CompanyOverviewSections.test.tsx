import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { TEST_IDS } from '@ajh/test-ids';

import { OVERVIEW, renderCompany } from './company-fixtures';

const navigate = vi.fn();
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => navigate }));

beforeEach(() => navigate.mockReset());

describe('company overview sections', () => {
  it('renders every section, opens an application and toggles the watch', async () => {
    const user = userEvent.setup();
    const setStarred = vi.fn().mockResolvedValue({ success: true });
    renderCompany({
      'companyOverview.get': vi.fn().mockResolvedValue(OVERVIEW),
      'discovery.setStarred': setStarred,
    });
    const apps = await screen.findByTestId(TEST_IDS.companies.overviewApplications);
    expect(within(apps).getByText('Backend Engineer')).toBeInTheDocument();
    expect(screen.getByTestId(TEST_IDS.companies.overviewPostings)).toHaveTextContent(
      'Platform Engineer'
    );
    expect(screen.getByTestId(TEST_IDS.companies.overviewOutreach)).toHaveTextContent('Ada');
    await user.click(within(apps).getByRole('button', { name: /Backend Engineer/ }));
    expect(navigate).toHaveBeenCalledWith({
      to: '/applications/$id',
      params: { id: 'a1' },
      search: { from: 'applications' },
    });
    await user.click(screen.getByTestId(TEST_IDS.companies.overviewWatchToggle));
    await waitFor(() =>
      expect(setStarred).toHaveBeenCalledWith({
        atsKind: 'greenhouse',
        slug: 'zeta',
        starred: true,
      })
    );
  });

  it('hides empty sections, including Postings when no scrape is loaded', async () => {
    const get = vi.fn().mockResolvedValue({ ...OVERVIEW, postings: [], outreach: [], watched: [] });
    renderCompany({ 'companyOverview.get': get });
    expect(await screen.findByTestId(TEST_IDS.companies.overviewApplications)).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('Zeta Systems');
    for (const id of [
      TEST_IDS.companies.overviewPostings,
      TEST_IDS.companies.overviewOutreach,
      TEST_IDS.companies.overviewWatched,
    ]) {
      expect(screen.queryByTestId(id)).not.toBeInTheDocument();
    }
  });

  it('labels outreach rows by name, else email, else generic, with a localized status', async () => {
    const base = {
      id: '',
      name: '',
      recipientEmail: '',
      role: '',
      status: '',
      jobUrl: '',
      purpose: '',
    };
    const outreach = [
      { ...base, id: 'o1', name: 'Ada', recipientEmail: 'a@z.io', status: 'sent' },
      { ...base, id: 'o2', recipientEmail: 'hr@z.io', status: 'draft' },
      { ...base, id: 'o3', recipientEmail: '', status: 'replied' },
    ];
    renderCompany({ 'companyOverview.get': vi.fn().mockResolvedValue({ ...OVERVIEW, outreach }) });
    const section = await screen.findByTestId(TEST_IDS.companies.overviewOutreach);
    const rows = within(section).getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('Ada');
    expect(rows[1]).toHaveTextContent('hr@z.io');
    expect(rows[2]).toHaveTextContent('Contact');
    expect(section).toHaveTextContent('Sent');
    expect(section).toHaveTextContent('Draft');
    expect(section).not.toHaveTextContent('replied');
  });
});
