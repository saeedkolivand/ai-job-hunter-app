import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { TEST_IDS } from '@ajh/test-ids';

import { makeQueryClient } from '@/test-support';

import {
  COMPANIES_SEARCH_INITIAL,
  useCompaniesSearchStore,
} from '../hooks/useCompaniesSearchStore';
import { COMPANIES, renderPage } from './test-harness';

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }));
vi.mock('./CompaniesMap', () => ({ CompaniesMap: () => null }));

beforeEach(() => useCompaniesSearchStore.setState(COMPANIES_SEARCH_INITIAL));

describe('CompaniesPage navigation survival', () => {
  it('keeps the results 10 minutes after leaving the page without a second search', async () => {
    const user = userEvent.setup();
    const search = vi.fn().mockResolvedValue({ companies: COMPANIES, limited: false });
    const queryClient = makeQueryClient();

    const first = renderPage({ 'nearbyCompanies.search': search }, queryClient);
    await user.click(screen.getByLabelText('Location'));
    await user.type(await screen.findByPlaceholderText('Search city or postcode…'), 'Berlin');
    await user.click(await screen.findByText('Berlin, Germany', { selector: 'button *, button' }));
    await user.click(screen.getByTestId(TEST_IDS.companies.submit));
    expect(await screen.findAllByTestId(TEST_IDS.companies.row)).toHaveLength(3);
    // 10 min away: past the default 5-min gcTime, inside the hook's 30-min retention.
    vi.useFakeTimers();
    first.unmount();
    vi.advanceTimersByTime(10 * 60_000);
    vi.useRealTimers();

    renderPage({ 'nearbyCompanies.search': search }, queryClient);
    expect(await screen.findAllByTestId(TEST_IDS.companies.row)).toHaveLength(3);
    expect(search).toHaveBeenCalledTimes(1);
  });
});
