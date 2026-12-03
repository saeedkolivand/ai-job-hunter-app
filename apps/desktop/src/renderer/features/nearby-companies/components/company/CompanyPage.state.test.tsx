import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import type { CompanyResearch } from '@ajh/shared';
import { TEST_IDS } from '@ajh/test-ids';

import { BRIEF, EMPTY, FULL, renderCompany } from './company-fixtures';

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }));

beforeEach(() => vi.clearAllMocks());
afterEach(() => vi.useRealTimers());

describe('CompanyPage state handling', () => {
  it('does not read research for a saved-company id that does not exist', async () => {
    const get = vi.fn().mockResolvedValue(null);
    renderCompany({ 'companyResearch.get': get }, undefined, 999);
    expect(await screen.findByText('Company not found')).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });

  it('keeps the elapsed time of a running research across a remount', async () => {
    const user = userEvent.setup();
    let finish: (r: CompanyResearch) => void = () => {};
    const run = vi.fn().mockReturnValue(new Promise<CompanyResearch>((r) => (finish = r)));
    const first = renderCompany({ 'companyResearch.run': run });
    await user.click(await screen.findByTestId(TEST_IDS.companies.researchRun));
    await screen.findByTestId(TEST_IDS.companies.researchProgress);
    first.unmount();

    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 20_000 });
    renderCompany({}, undefined, 7, first);
    const progress = await screen.findByTestId(TEST_IDS.companies.researchProgress);
    expect(progress).toHaveTextContent(/\b2\d s/);
    finish({ ...EMPTY, brief: { ...BRIEF, summary: 'Done.' } });
  });

  it('disables Watch until the watch list is known, and offers a retry when it fails', async () => {
    const user = userEvent.setup();
    const watched = vi
      .fn()
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValue([
        { atsKind: 'greenhouse', slug: 'zeta', seenCount: 1, starred: true, source: 'scrape' },
      ]);
    renderCompany({
      'companyResearch.get': vi.fn().mockResolvedValue(FULL),
      'discovery.watched': watched,
    });
    expect(await screen.findByText('The watch list could not be loaded.')).toBeInTheDocument();
    const watch = screen.getByTestId(TEST_IDS.companies.researchWatch);
    expect(watch).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    await vi.waitFor(() => expect(watch).toBeEnabled());
    expect(watch).toHaveAttribute('aria-pressed', 'true');
  });

  it('tells the user when a link cannot be opened', async () => {
    const user = userEvent.setup();
    renderCompany({
      'companyResearch.get': vi.fn().mockResolvedValue(FULL),
      'system.openExternal': vi.fn().mockRejectedValue(new Error('nope')),
    });
    await user.click(await screen.findByRole('button', { name: 'Zeta raises' }));
    expect(await screen.findByText('Could not open the link.')).toBeInTheDocument();
  });
});
