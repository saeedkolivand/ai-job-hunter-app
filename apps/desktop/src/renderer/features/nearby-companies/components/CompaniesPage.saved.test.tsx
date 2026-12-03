import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { TEST_IDS } from '@ajh/test-ids';

import {
  COMPANIES_SEARCH_INITIAL,
  useCompaniesSearchStore,
} from '../hooks/useCompaniesSearchStore';
import { renderPage, SAVED } from './test-harness';

const navigate = vi.fn();
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => navigate }));

const list = vi.fn();
type User = ReturnType<typeof userEvent.setup>;

async function openSavedTab(user: User, overrides = {}) {
  renderPage({ 'companyContacts.list': list, ...overrides });
  await user.click(await screen.findByRole('tab', { name: /^Saved/ }));
}

beforeEach(() => {
  navigate.mockReset();
  list.mockReset().mockResolvedValue(SAVED);
  useCompaniesSearchStore.setState(COMPANIES_SEARCH_INITIAL);
});

describe('CompaniesPage saved tab', () => {
  it('opens the company page from the name and from Research', async () => {
    const user = userEvent.setup();
    await openSavedTab(user);
    await user.click(await screen.findByTestId(TEST_IDS.companies.companyLink));
    await user.click(screen.getByTestId(TEST_IDS.companies.companyResearchAction));
    expect(navigate).toHaveBeenCalledTimes(2);
    const dest = { to: '/companies/$companyId', params: { companyId: '7' } };
    expect(navigate).toHaveBeenNthCalledWith(1, dest);
    expect(navigate).toHaveBeenNthCalledWith(2, dest);
  });

  it('lists saved companies with contacts and a count on the tab', async () => {
    const user = userEvent.setup();
    await openSavedTab(user);
    const company = await screen.findByTestId(TEST_IDS.companies.savedCompany);
    expect(within(company).getByRole('heading')).toHaveTextContent('Zeta Systems');
    expect(within(company).getAllByTestId(TEST_IDS.companies.savedContact)).toHaveLength(1);
    expect(within(company).getByText(/OpenStreetMap/)).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Saved (1)' })).toBeInTheDocument();
  });

  it('shows the empty state when nothing is saved', async () => {
    const user = userEvent.setup();
    list.mockResolvedValue([]);
    await openSavedTab(user);
    expect(await screen.findByText('No saved contacts yet')).toBeInTheDocument();
  });

  it('deletes a contact only after ConfirmModal confirmation, then refreshes the list', async () => {
    const user = userEvent.setup();
    const deleteContact = vi.fn().mockResolvedValue(undefined);
    await openSavedTab(user, { 'companyContacts.deleteContact': deleteContact });
    await user.click(await screen.findByTestId(TEST_IDS.companies.deleteContact));
    expect(deleteContact).not.toHaveBeenCalled();
    expect(await screen.findByText('Delete this contact?')).toBeInTheDocument();

    const calls = list.mock.calls.length;
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(deleteContact).toHaveBeenCalledWith(11));
    await waitFor(() => expect(list.mock.calls.length).toBeGreaterThan(calls));
  });

  it('cancelling the confirmation deletes nothing', async () => {
    const user = userEvent.setup();
    const deleteCompany = vi.fn().mockResolvedValue(undefined);
    await openSavedTab(user, { 'companyContacts.deleteCompany': deleteCompany });
    await user.click(await screen.findByTestId(TEST_IDS.companies.deleteCompany));
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(deleteCompany).not.toHaveBeenCalled();
  });

  it('deletes a company by id after confirmation', async () => {
    const user = userEvent.setup();
    const deleteCompany = vi.fn().mockResolvedValue(undefined);
    await openSavedTab(user, { 'companyContacts.deleteCompany': deleteCompany });
    await user.click(await screen.findByTestId(TEST_IDS.companies.deleteCompany));
    await user.click(await screen.findByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(deleteCompany).toHaveBeenCalledWith(7));
  });

  it('saves notes on blur, and only when they changed', async () => {
    const user = userEvent.setup();
    const updateNotes = vi.fn().mockResolvedValue(undefined);
    await openSavedTab(user, { 'companyContacts.updateNotes': updateNotes });
    const notes = await screen.findByTestId(TEST_IDS.companies.notes);

    await user.click(notes);
    await user.tab();
    expect(updateNotes).not.toHaveBeenCalled();

    await user.clear(notes);
    await user.type(notes, 'call monday');
    await user.tab();
    await waitFor(() => expect(updateNotes).toHaveBeenCalledWith(11, 'call monday'));
  });

  it('persists a reverted draft that is blurred while the previous save is still in flight', async () => {
    const user = userEvent.setup();
    let finishFirst: () => void = () => {};
    const updateNotes = vi
      .fn()
      .mockImplementationOnce(() => new Promise<void>((r) => (finishFirst = r)))
      .mockResolvedValue(undefined);
    await openSavedTab(user, { 'companyContacts.updateNotes': updateNotes });
    const notes = await screen.findByTestId(TEST_IDS.companies.notes);

    await user.clear(notes);
    await user.type(notes, 'new');
    await user.tab();
    await waitFor(() => expect(updateNotes).toHaveBeenCalledWith(11, 'new'));
    await user.clear(notes);
    await user.type(notes, 'old note');
    await user.tab();
    await waitFor(() => expect(updateNotes).toHaveBeenLastCalledWith(11, 'old note'));
    finishFirst();
  });
});
