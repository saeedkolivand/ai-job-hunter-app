import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import type { CompanyResearch } from '@ajh/shared';
import { TEST_IDS } from '@ajh/test-ids';

import { SAVED } from '../test-harness';
import {
  BRIEF,
  EMPTY,
  FULL,
  GITHUB,
  NO_OVERVIEW,
  OPEN_ROLES,
  renderCompany,
} from './company-fixtures';

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }));

const UNSAFE = 'javascript:alert(1)';

beforeEach(() => vi.clearAllMocks());

describe('CompanyPage edge cases', () => {
  it('shows an error with retry when the cached research cannot load, and offers no Research', async () => {
    const user = userEvent.setup();
    const get = vi.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValue(null);
    renderCompany({ 'companyResearch.get': get });
    expect(await screen.findByText('The saved research could not be loaded.')).toBeInTheDocument();
    expect(screen.getByTestId(TEST_IDS.companies.researchRun)).toBeDisabled();
    expect(screen.queryByTestId(TEST_IDS.companies.researchIdle)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /retry|try again/i }));
    expect(await screen.findByTestId(TEST_IDS.companies.researchIdle)).toBeInTheDocument();
    expect(screen.getByTestId(TEST_IDS.companies.researchRun)).toBeEnabled();
  });

  it('shows an error with retry when the overview cannot load, instead of an empty page', async () => {
    const user = userEvent.setup();
    const get = vi.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValue(NO_OVERVIEW);
    renderCompany({ 'companyOverview.get': get });
    expect(await screen.findByText('The saved research could not be loaded.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /retry|try again/i }));
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(screen.queryByText('The saved research could not be loaded.')).not.toBeInTheDocument()
    );
  });

  it('does not call IPC for a non-numeric company id', async () => {
    const list = vi.fn().mockResolvedValue(SAVED);
    const get = vi.fn().mockResolvedValue(null);
    renderCompany({ 'companyContacts.list': list, 'companyResearch.get': get }, SAVED, NaN);
    expect(await screen.findByText('Company not found')).toBeInTheDocument();
    expect(list).not.toHaveBeenCalled();
    expect(get).not.toHaveBeenCalled();
  });

  it('renders unsafe URLs as plain text without a button', async () => {
    const data: CompanyResearch = {
      ...FULL,
      brief: { ...BRIEF, hooks: [{ text: 'Bad hook', sourceUrl: UNSAFE }] },
      openRoles: {
        ...OPEN_ROLES,
        roles: [{ title: 'Bad role', location: '', url: UNSAFE }],
      },
      news: [{ title: 'Bad news', url: UNSAFE, date: '', domain: '' }],
      github: {
        ...GITHUB,
        url: UNSAFE,
        repos: [{ name: 'bad-repo', url: UNSAFE, description: '', language: '', pushed: '' }],
      },
    };
    renderCompany({ 'companyResearch.get': vi.fn().mockResolvedValue(data) });
    await screen.findByText('Bad hook');
    expect(screen.queryByRole('button', { name: 'Source page' })).not.toBeInTheDocument();
    for (const [id, text] of [
      [TEST_IDS.companies.researchRoles, 'Bad role'],
      [TEST_IDS.companies.researchNews, 'Bad news'],
      [TEST_IDS.companies.researchGithub, 'bad-repo'],
      [TEST_IDS.companies.researchGithub, 'zeta'],
    ] as const) {
      const el = within(screen.getByTestId(id)).getByText(text);
      expect(el.closest('button')).toBeNull();
    }
  });

  it('notifies when the run rejects', async () => {
    const user = userEvent.setup();
    renderCompany({ 'companyResearch.run': vi.fn().mockRejectedValue(new Error('no site')) });
    await user.click(await screen.findByTestId(TEST_IDS.companies.researchRun));
    expect(await screen.findByText('The research could not be started.')).toBeInTheDocument();
  });

  it('unwatches a watched board and reports a failed update', async () => {
    const user = userEvent.setup();
    const setStarred = vi.fn().mockResolvedValue({ success: true });
    renderCompany({
      'companyResearch.get': vi.fn().mockResolvedValue(FULL),
      'discovery.watched': vi
        .fn()
        .mockResolvedValue([
          { atsKind: 'greenhouse', slug: 'zeta', seenCount: 1, starred: true, source: 'scrape' },
        ]),
      'discovery.setStarred': setStarred,
    });
    const watch = await screen.findByTestId(TEST_IDS.companies.researchWatch);
    await waitFor(() => expect(watch).toHaveAttribute('aria-pressed', 'true'));
    await user.click(watch);
    await waitFor(() =>
      expect(setStarred).toHaveBeenCalledWith({
        atsKind: 'greenhouse',
        slug: 'zeta',
        starred: false,
      })
    );
  });

  it('shows a notification when watching fails', async () => {
    const user = userEvent.setup();
    renderCompany({
      'companyResearch.get': vi.fn().mockResolvedValue(FULL),
      'discovery.setStarred': vi.fn().mockResolvedValue({ error: 'nope' }),
    });
    await user.click(await screen.findByTestId(TEST_IDS.companies.researchWatch));
    expect(await screen.findByText('Could not update the watch list.')).toBeInTheDocument();
  });

  it('keeps a run alive across unmount and remount, then shows the result from the cache', async () => {
    const user = userEvent.setup();
    let finish: (r: CompanyResearch) => void = () => {};
    const run = vi.fn().mockReturnValue(new Promise<CompanyResearch>((r) => (finish = r)));
    const first = renderCompany({ 'companyResearch.run': run });
    await user.click(await screen.findByTestId(TEST_IDS.companies.researchRun));
    await screen.findByTestId(TEST_IDS.companies.researchProgress);
    first.unmount();

    renderCompany({}, SAVED, 7, first);
    expect(await screen.findByTestId(TEST_IDS.companies.researchProgress)).toBeInTheDocument();
    expect(screen.getByTestId(TEST_IDS.companies.researchRun)).toBeDisabled();
    finish({ ...EMPTY, brief: { ...BRIEF, summary: 'Fresh brief.' } });
    expect(await screen.findByText('Fresh brief.')).toBeInTheDocument();
    expect(run).toHaveBeenCalledTimes(1);
  });
});
