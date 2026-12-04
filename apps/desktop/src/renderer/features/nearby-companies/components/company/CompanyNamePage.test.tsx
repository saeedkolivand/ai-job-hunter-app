import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import type { CompanyOverview } from '@ajh/shared';
import { TEST_IDS } from '@ajh/test-ids';
import { NotificationProvider } from '@ajh/ui';

import { createMockClient, makeQueryClient, withProviders } from '@/test-support';

import { EMPTY, NO_OVERVIEW } from './company-fixtures';
import { CompanyNamePage } from './CompanyNamePage';

const navigate = vi.fn();
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => navigate }));

beforeEach(() => navigate.mockReset());

const UNSAVED: CompanyOverview = { ...NO_OVERVIEW, savedCompanyId: undefined, website: undefined };

function setup(extra: Record<string, (...args: never[]) => unknown> = {}) {
  const overrides = {
    'companyOverview.get': vi.fn().mockResolvedValue(UNSAVED),
    'companyOverview.suggestWebsite': vi.fn().mockResolvedValue({
      suggestions: [{ url: 'https://zeta.example', source: 'wikidata' }],
      warnings: [],
    }),
    'companyContacts.createCompany': vi.fn().mockResolvedValue(9),
    'companyContacts.list': vi.fn().mockResolvedValue([]),
    'companyResearch.run': vi.fn().mockResolvedValue(EMPTY),
    'companyResearch.get': vi.fn().mockResolvedValue(null),
    ...extra,
  };
  const client = createMockClient(overrides);
  render(
    <NotificationProvider>
      <CompanyNamePage name="Zeta Systems" />
    </NotificationProvider>,
    { wrapper: withProviders(client, makeQueryClient()) }
  );
  return overrides;
}

describe('CompanyNamePage', () => {
  it('sends nothing to Wikidata until the click, then lists the suggestions', async () => {
    const user = userEvent.setup();
    const o = setup();
    await screen.findByTestId(TEST_IDS.companies.websiteSuggest);
    expect(o['companyOverview.suggestWebsite']).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Suggest a website' }));
    expect(await screen.findByTestId(TEST_IDS.companies.websiteSuggestion)).toHaveTextContent(
      'https://zeta.example'
    );
    expect(o['companyOverview.suggestWebsite']).toHaveBeenCalledWith('Zeta Systems');
  });

  it('confirming creates the company, starts the research and opens its page', async () => {
    const user = userEvent.setup();
    const o = setup();
    await user.click(await screen.findByRole('button', { name: 'Suggest a website' }));
    await user.click(await screen.findByRole('button', { name: /Use this website/ }));
    await waitFor(() =>
      expect(o['companyContacts.createCompany']).toHaveBeenCalledWith(
        'Zeta Systems',
        'https://zeta.example'
      )
    );
    await waitFor(() => expect(o['companyResearch.run']).toHaveBeenCalledWith(9, undefined));
    expect(navigate).toHaveBeenCalledWith({
      to: '/companies/$companyId',
      params: { companyId: '9' },
    });
  });

  it('toasts when the research fails to run after the page was left', async () => {
    const user = userEvent.setup();
    let rejectRun: (e: Error) => void = () => undefined;
    const run = vi.fn(() => new Promise((_, reject) => (rejectRun = reject)));
    const client = createMockClient({
      'companyOverview.get': vi.fn().mockResolvedValue(UNSAVED),
      'companyOverview.suggestWebsite': vi.fn().mockResolvedValue({
        suggestions: [{ url: 'https://zeta.example', source: 'wikidata' }],
        warnings: [],
      }),
      'companyContacts.createCompany': vi.fn().mockResolvedValue(9),
      'companyContacts.list': vi.fn().mockResolvedValue([]),
      'companyResearch.run': run,
      'companyResearch.get': vi.fn().mockResolvedValue(null),
    });
    const { rerender } = render(
      <NotificationProvider>
        <CompanyNamePage name="Zeta Systems" />
      </NotificationProvider>,
      { wrapper: withProviders(client, makeQueryClient()) }
    );
    await user.click(await screen.findByRole('button', { name: 'Suggest a website' }));
    await user.click(await screen.findByRole('button', { name: /Use this website/ }));
    await waitFor(() => expect(run).toHaveBeenCalled());
    rerender(<NotificationProvider>{null}</NotificationProvider>);
    expect(screen.queryByTestId(TEST_IDS.companies.websiteSuggest)).not.toBeInTheDocument();
    rejectRun(new Error('boom'));
    expect(
      await screen.findByText('The company was saved, but its research could not be started.')
    ).toBeInTheDocument();
  });

  it('rejects a non-http manual website and accepts a valid one', async () => {
    const user = userEvent.setup();
    const o = setup();
    const input = await screen.findByTestId(TEST_IDS.companies.websiteManualInput);
    await user.type(input, 'ftp://zeta.example');
    await user.click(screen.getByTestId(TEST_IDS.companies.websiteManualUse));
    expect(screen.getByTestId(TEST_IDS.companies.websiteInvalid)).toBeInTheDocument();
    expect(o['companyContacts.createCompany']).not.toHaveBeenCalled();
    await user.clear(input);
    await user.type(input, 'zeta.example');
    await user.click(screen.getByTestId(TEST_IDS.companies.websiteManualUse));
    await waitFor(() =>
      expect(o['companyContacts.createCompany']).toHaveBeenCalledWith(
        'Zeta Systems',
        'https://zeta.example'
      )
    );
  });

  it('shows the failure message for a failed lookup, and retries it', async () => {
    const user = userEvent.setup();
    const suggest = vi
      .fn()
      .mockResolvedValueOnce({
        suggestions: [],
        warnings: [{ code: 'sourceTimedOut', source: 'wikidata' }],
      })
      .mockResolvedValue({
        suggestions: [{ url: 'https://zeta.example', source: 'wikidata' }],
        warnings: [],
      });
    setup({ 'companyOverview.suggestWebsite': suggest });
    await user.click(await screen.findByRole('button', { name: 'Suggest a website' }));
    expect(await screen.findByText(/suggestions could not be loaded/)).toBeInTheDocument();
    expect(screen.queryByText(/No website found/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByTestId(TEST_IDS.companies.websiteSuggestion)).toBeInTheDocument();
    expect(suggest).toHaveBeenCalledTimes(2);
  });

  it('shows "none found" for a clean empty result', async () => {
    const user = userEvent.setup();
    setup({
      'companyOverview.suggestWebsite': vi
        .fn()
        .mockResolvedValue({ suggestions: [], warnings: [] }),
    });
    await user.click(await screen.findByRole('button', { name: 'Suggest a website' }));
    expect(await screen.findByText(/No website found/)).toBeInTheDocument();
  });

  it('starts the research even when the page is left before the create resolves', async () => {
    const user = userEvent.setup();
    let resolveCreate: (id: number) => void = () => undefined;
    const run = vi.fn().mockResolvedValue(EMPTY);
    const o = setup({
      'companyContacts.createCompany': vi.fn(() => new Promise<number>((r) => (resolveCreate = r))),
      'companyResearch.run': run,
    });
    await user.click(await screen.findByRole('button', { name: 'Suggest a website' }));
    await user.click(await screen.findByRole('button', { name: /Use this website/ }));
    await waitFor(() => expect(o['companyContacts.createCompany']).toHaveBeenCalled());
    cleanup();
    resolveCreate(9);
    await waitFor(() => expect(run).toHaveBeenCalledWith(9, undefined));
    expect(navigate).not.toHaveBeenCalled();
  });

  it('forwards an already saved company to its page', async () => {
    setup({ 'companyOverview.get': vi.fn().mockResolvedValue({ ...UNSAVED, savedCompanyId: 7 }) });
    await waitFor(() =>
      expect(navigate).toHaveBeenCalledWith({
        to: '/companies/$companyId',
        params: { companyId: '7' },
        replace: true,
      })
    );
  });
});
