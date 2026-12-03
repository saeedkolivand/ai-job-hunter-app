import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import type { CompanyResearch, SavedCompany } from '@ajh/shared';
import { TEST_IDS } from '@ajh/test-ids';

import { SAVED } from '../test-harness';
import { EMPTY, FULL, renderCompany } from './company-fixtures';

const navigate = vi.fn();
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => navigate }));

beforeEach(() => navigate.mockReset());

describe('CompanyPage', () => {
  it('offers Research and runs it for a never-researched company', async () => {
    const user = userEvent.setup();
    const run = vi.fn().mockResolvedValue(EMPTY);
    renderCompany({ 'companyResearch.run': run });
    expect(await screen.findByTestId(TEST_IDS.companies.researchIdle)).toBeInTheDocument();
    await user.click(screen.getByTestId(TEST_IDS.companies.researchRun));
    await waitFor(() => expect(run).toHaveBeenCalledWith(7, undefined));
    expect(await screen.findByRole('button', { name: 'Refresh' })).toBeInTheDocument();
    expect(screen.queryByTestId(TEST_IDS.companies.researchIdle)).not.toBeInTheDocument();
  });

  it('shows progress while the run is in flight and disables the button', async () => {
    const user = userEvent.setup();
    let finish: (r: CompanyResearch) => void = () => {};
    const run = vi.fn().mockReturnValue(new Promise<CompanyResearch>((r) => (finish = r)));
    renderCompany({ 'companyResearch.run': run });
    await user.click(await screen.findByTestId(TEST_IDS.companies.researchRun));
    expect(await screen.findByTestId(TEST_IDS.companies.researchProgress)).toBeInTheDocument();
    expect(screen.getByTestId(TEST_IDS.companies.researchRun)).toBeDisabled();
    finish(EMPTY);
    await waitFor(() =>
      expect(screen.queryByTestId(TEST_IDS.companies.researchProgress)).not.toBeInTheDocument()
    );
  });

  it('renders every section of a full result and watches the board', async () => {
    const user = userEvent.setup();
    const setStarred = vi.fn().mockResolvedValue({ success: true });
    renderCompany({
      'companyResearch.get': vi.fn().mockResolvedValue(FULL),
      'discovery.setStarred': setStarred,
    });
    expect(await screen.findByText('Zeta builds payment software.')).toBeInTheDocument();
    for (const id of [
      TEST_IDS.companies.researchHooks,
      TEST_IDS.companies.researchFit,
      TEST_IDS.companies.researchRoles,
      TEST_IDS.companies.researchFacts,
      TEST_IDS.companies.researchNews,
      TEST_IDS.companies.researchGithub,
      TEST_IDS.companies.companyContacts,
    ]) {
      expect(screen.getByTestId(id)).toBeInTheDocument();
    }
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Zeta Systems');
    expect(
      within(screen.getByTestId(TEST_IDS.companies.researchRoles)).getByText('Backend Engineer')
    ).toBeInTheDocument();
    expect(screen.queryByTestId(TEST_IDS.companies.researchPartial)).not.toBeInTheDocument();
    await user.click(screen.getByTestId(TEST_IDS.companies.researchWatch));
    await waitFor(() =>
      expect(setStarred).toHaveBeenCalledWith({
        atsKind: 'greenhouse',
        slug: 'zeta',
        starred: true,
      })
    );
  });

  it('replaces brief and fit with a hint when no AI provider is set, and summarises failures quietly', async () => {
    renderCompany({
      'companyResearch.get': vi.fn().mockResolvedValue({
        ...EMPTY,
        warnings: [
          { code: 'briefNoProvider' },
          { code: 'sourceFailed', source: 'GDELT', detail: 'HTTP 500' },
        ],
      }),
    });
    expect(await screen.findByTestId(TEST_IDS.companies.researchNoProvider)).toBeInTheDocument();
    expect(screen.getByTestId(TEST_IDS.companies.researchPartial)).toHaveTextContent('news');
    expect(screen.queryByTestId(TEST_IDS.companies.researchBrief)).not.toBeInTheDocument();
    expect(screen.queryByTestId(TEST_IDS.companies.researchFit)).not.toBeInTheDocument();
    expect(screen.queryByTestId(TEST_IDS.companies.researchNews)).not.toBeInTheDocument();
  });

  it('explains a missing website and disables Research', async () => {
    const noSite: SavedCompany[] = SAVED.map((s) => ({
      ...s,
      company: { ...s.company, website: '' },
    }));
    renderCompany({}, noSite);
    expect(await screen.findByTestId(TEST_IDS.companies.researchNoWebsite)).toBeInTheDocument();
    expect(screen.getByTestId(TEST_IDS.companies.researchRun)).toBeDisabled();
  });

  it('shows not-found for an unknown company', async () => {
    renderCompany({}, []);
    expect(await screen.findByText('Company not found')).toBeInTheDocument();
  });
});
