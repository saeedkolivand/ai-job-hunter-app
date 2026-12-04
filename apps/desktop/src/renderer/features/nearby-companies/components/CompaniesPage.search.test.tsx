import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { TEST_IDS } from '@ajh/test-ids';

import { VIEW_MODE_STORAGE_KEY } from '../constants';
import {
  COMPANIES_SEARCH_INITIAL,
  useCompaniesSearchStore,
} from '../hooks/useCompaniesSearchStore';
import { BERLIN, COMPANIES, renderPage } from './test-harness';

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }));
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => navigate }));

// The real Leaflet map is exercised in CompaniesMap.test.tsx; here a stub renders one labelled
// pin per company so the page wiring (lazy load, selection, scrolling) is what is under test.
vi.mock('./CompaniesMap', () => ({
  default: (p: {
    companies: { name: string; distanceKm: number }[];
    pinLabel: (c: unknown, i: number) => string;
    onSelect: (i: number, from: 'map') => void;
  }) => (
    <div data-testid="companies-map">
      {p.companies.map((c, i) => (
        <span key={c.name} data-pin={p.pinLabel(c, i)} onClick={() => p.onSelect(i, 'map')} />
      ))}
    </div>
  ),
}));

const search = vi.fn();
type User = ReturnType<typeof userEvent.setup>;

/** LocationInput is a popover: open it, type, pick the geocoded suggestion. */
async function pickLocation(user: User) {
  await user.click(screen.getByLabelText('Location'));
  await user.type(await screen.findByPlaceholderText('Search city or postcode…'), 'Berlin');
  await user.click(await screen.findByText('Berlin, Germany', { selector: 'button *, button' }));
}

async function submitSearch(user: User) {
  await pickLocation(user);
  await user.click(screen.getByTestId(TEST_IDS.companies.submit));
}

const mapToggle = () =>
  within(screen.getByTestId(TEST_IDS.companies.viewToggle)).getByRole('radio', { name: 'Map' });

async function firstRows() {
  const rows = await screen.findAllByTestId(TEST_IDS.companies.row);
  return rows as [HTMLElement, HTMLElement, HTMLElement];
}

beforeEach(() => {
  search.mockReset().mockResolvedValue({ companies: COMPANIES, limited: false });
  navigate.mockReset();
  localStorage.clear();
  useCompaniesSearchStore.setState(COMPANIES_SEARCH_INITIAL);
});

describe('CompaniesPage search tab', () => {
  it('queries only after submit, with the exact payload, and keeps the returned order', async () => {
    const user = userEvent.setup();
    renderPage({ 'nearbyCompanies.search': search });

    await pickLocation(user);
    expect(search).not.toHaveBeenCalled();
    await user.click(screen.getByTestId(TEST_IDS.companies.submit));

    const rows = await firstRows();
    expect(search).toHaveBeenCalledTimes(1);
    expect(search).toHaveBeenCalledWith({
      lat: 52.52,
      lon: 13.4,
      radiusKm: 10,
      category: 'software',
    });
    expect(rows.map((r) => within(r).getByRole('heading').textContent)).toEqual([
      'Zeta Systems0.8 km',
      'Alpha GmbH2.4 km',
      'Mid Corp3.1 km',
    ]);
    expect(screen.getByText(/3 companies within 10 km of Berlin, Germany/)).toBeInTheDocument();
  });

  it('shows OSM email with copy/mailto/tel/save; Save posts source osm then shows a disabled "Saved ✓"', async () => {
    const user = userEvent.setup();
    const save = vi.fn().mockResolvedValue({});
    renderPage({ 'nearbyCompanies.search': search, 'companyContacts.save': save });
    await submitSearch(user);
    const [zeta] = await firstRows();

    expect(within(zeta).getByRole('link', { name: 'jobs@zeta.example' })).toHaveAttribute(
      'href',
      'mailto:jobs@zeta.example'
    );
    expect(within(zeta).getByRole('link', { name: '+49 30 1234567' })).toHaveAttribute(
      'href',
      'tel:+49301234567'
    );
    expect(within(zeta).getByTestId(TEST_IDS.companies.copyEmail)).toBeInTheDocument();

    await user.click(within(zeta).getByTestId(TEST_IDS.companies.saveEmail));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(save.mock.calls[0]?.[0]).toMatchObject({ name: 'Zeta Systems', lat: 52.5, lon: 13.4 });
    expect(save.mock.calls[0]?.[1]).toMatchObject({
      email: 'jobs@zeta.example',
      source: 'osm',
      sourceUrl: 'https://www.openstreetmap.org/node/1',
    });
    expect(await within(zeta).findByRole('button', { name: 'Saved ✓' })).toBeDisabled();
  });

  it('copies the email to the clipboard', async () => {
    const user = userEvent.setup();
    renderPage({ 'nearbyCompanies.search': search });
    await submitSearch(user);
    const [zeta] = await firstRows();
    // user-event installs its own clipboard stub on setup(); read through it.
    await user.click(within(zeta).getByTestId(TEST_IDS.companies.copyEmail));
    expect(await navigator.clipboard.readText()).toBe('jobs@zeta.example');
    expect(await within(zeta).findByText('Copied')).toBeInTheDocument();
  });

  it('never renders a javascript: website as an openable link', async () => {
    const user = userEvent.setup();
    renderPage({ 'nearbyCompanies.search': search });
    await submitSearch(user);
    const [zeta, alpha] = await firstRows();
    expect(within(zeta).getByRole('button', { name: /website/i })).toBeInTheDocument();
    expect(within(alpha).queryByRole('button', { name: /website/i })).toBeNull();
    expect(document.querySelector('a[href^="javascript:"]')).toBeNull();
  });

  it('shows the empty state for zero results', async () => {
    const user = userEvent.setup();
    search.mockResolvedValue({ companies: [], limited: false });
    renderPage({ 'nearbyCompanies.search': search });
    await submitSearch(user);
    expect(await screen.findByTestId(TEST_IDS.companies.empty)).toHaveTextContent(
      'No companies found'
    );
  });

  it('maps a RateLimited "busy" rejection to the busy copy and does not retry', async () => {
    const user = userEvent.setup();
    search.mockRejectedValue('Overpass is busy, retry later');
    renderPage({ 'nearbyCompanies.search': search });
    await submitSearch(user);
    expect(await screen.findByTestId(TEST_IDS.companies.error)).toHaveTextContent(
      'OpenStreetMap is busy, try again in a minute'
    );
    expect(search).toHaveBeenCalledTimes(1);
  });

  it('uses the generic copy for a non-busy failure', async () => {
    const user = userEvent.setup();
    search.mockRejectedValue(new Error('boom'));
    renderPage({ 'nearbyCompanies.search': search });
    await submitSearch(user);
    expect(await screen.findByTestId(TEST_IDS.companies.error)).not.toHaveTextContent('busy');
  });

  it('lazy-loads the map with a labelled pin per company and remembers the choice across a remount', async () => {
    const user = userEvent.setup();
    const first = renderPage({ 'nearbyCompanies.search': search });
    await submitSearch(user);
    await firstRows();
    expect(screen.queryByTestId(TEST_IDS.companies.map)).toBeNull();

    await user.click(mapToggle());
    expect(await screen.findByTestId(TEST_IDS.companies.map)).toBeInTheDocument();
    const pins = [...document.querySelectorAll<HTMLElement>('[data-pin]')].map(
      (p) => p.dataset.pin
    );
    expect(pins).toContain('1. Zeta Systems, 0.8 km');
    expect(pins).toContain('3. Mid Corp, 3.1 km');
    expect(localStorage.getItem(VIEW_MODE_STORAGE_KEY)).toBe('map');

    first.unmount();
    renderPage({ 'nearbyCompanies.search': search });
    await submitSearch(user);
    expect(await screen.findByTestId(TEST_IDS.companies.map)).toBeInTheDocument();
  });

  it('scrolls only the list box, never the page, when a map pin is selected', async () => {
    const user = userEvent.setup();
    const pageScroll = vi.fn();
    Element.prototype.scrollIntoView = pageScroll;
    renderPage({ 'nearbyCompanies.search': search });
    await submitSearch(user);
    await firstRows();
    await user.click(mapToggle());
    await screen.findByTestId(TEST_IDS.companies.map);

    const box = screen.getByTestId(TEST_IDS.companies.list).parentElement as HTMLElement;
    expect(box).toHaveClass('overflow-y-auto');
    const row = document.getElementById('companies-row-2') as HTMLElement;
    Object.defineProperty(row, 'offsetTop', { value: 120 });
    fireEvent.click(document.querySelector('[data-pin^="3."]') as HTMLElement);

    await waitFor(() => expect(box.scrollTop).toBe(120));
    expect(pageScroll).not.toHaveBeenCalled();
  });

  it('still works when localStorage throws', async () => {
    const user = userEvent.setup();
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('denied');
    });
    renderPage({ 'nearbyCompanies.search': search });
    await submitSearch(user);
    await firstRows();
    fireEvent.click(mapToggle());
    expect(await screen.findByTestId(TEST_IDS.companies.map)).toBeInTheDocument();
    vi.restoreAllMocks();
  });

  it('"Search jobs" navigates to /jobs with the company name', async () => {
    const user = userEvent.setup();
    renderPage({ 'nearbyCompanies.search': search });
    await submitSearch(user);
    const [, alpha] = await firstRows();
    await user.click(within(alpha).getByTestId(TEST_IDS.companies.searchJobs));
    expect(navigate).toHaveBeenCalledWith({ to: '/jobs', search: { company: 'Alpha GmbH' } });
  });

  it('"Company page" opens the company-name route with the trimmed name', async () => {
    const user = userEvent.setup();
    renderPage({ 'nearbyCompanies.search': search });
    await submitSearch(user);
    const [, alpha] = await firstRows();
    await user.click(within(alpha).getByTestId(TEST_IDS.companies.openCompanyPage));
    expect(navigate).toHaveBeenCalledWith({
      to: '/companies/name/$name',
      params: { name: 'Alpha GmbH' },
    });
  });

  it('hides "Company page" for a blank company name', async () => {
    const user = userEvent.setup();
    search.mockResolvedValue({ companies: [{ ...COMPANIES[0], name: '   ' }], limited: false });
    renderPage({ 'nearbyCompanies.search': search });
    await submitSearch(user);
    const [row] = await firstRows();
    expect(within(row).queryByTestId(TEST_IDS.companies.openCompanyPage)).toBeNull();
  });

  it('keeps the results when switching to Saved and back', async () => {
    const user = userEvent.setup();
    renderPage({ 'nearbyCompanies.search': search });
    await submitSearch(user);
    await firstRows();

    await user.click(screen.getByRole('tab', { name: /^Saved/ }));
    await user.click(screen.getByRole('tab', { name: /^Search/ }));
    expect(await firstRows()).toHaveLength(3);
  });

  it('shows the reduced-results notice only when the backend reports a limited fallback', async () => {
    const user = userEvent.setup();
    search.mockResolvedValue({ companies: [COMPANIES[0]], limited: true });
    const first = renderPage({ 'nearbyCompanies.search': search });
    await submitSearch(user);
    await firstRows();
    expect(screen.getByTestId(TEST_IDS.companies.limitedNotice)).toHaveTextContent(
      /nearest 50 only/
    );

    first.unmount();
    search.mockResolvedValue({ companies: [COMPANIES[0]], limited: false });
    renderPage({ 'nearbyCompanies.search': search });
    await submitSearch(user);
    await firstRows();
    expect(screen.queryByTestId(TEST_IDS.companies.limitedNotice)).toBeNull();
  });

  it('keeps the reduced-results notice on an empty limited result', async () => {
    const user = userEvent.setup();
    search.mockResolvedValue({ companies: [], limited: true });
    renderPage({ 'nearbyCompanies.search': search });
    await submitSearch(user);
    expect(await screen.findByTestId(TEST_IDS.companies.empty)).toBeInTheDocument();
    expect(screen.getByTestId(TEST_IDS.companies.limitedNotice)).toBeInTheDocument();
  });

  it('shows a phone number that cannot be a tel: link as plain text', async () => {
    const user = userEvent.setup();
    search.mockResolvedValue({
      companies: [{ ...COMPANIES[0], phone: '+49 (0)30 123456' }],
      limited: false,
    });
    renderPage({ 'nearbyCompanies.search': search });
    await submitSearch(user);
    const [row] = await firstRows();
    expect(within(row).getByText('+49 (0)30 123456')).toBeInTheDocument();
    expect(within(row).queryByRole('link', { name: '+49 (0)30 123456' })).toBeNull();
  });

  it('drops a geocode answer once the location was edited (no stale coordinates)', async () => {
    const user = userEvent.setup();
    let resolveFirst: (v: unknown) => void = () => {};
    const hamburg = { display: 'Hamburg, Germany', lat: 53.55, lon: 9.99 };
    const suggest = vi
      .fn()
      .mockImplementationOnce(() => new Promise((r) => (resolveFirst = r)))
      .mockResolvedValue([hamburg]);
    renderPage({
      'nearbyCompanies.search': search,
      'geocode.suggest': suggest,
      'jobPreferences.get': vi.fn().mockResolvedValue({ location: 'Berlin' }),
    });
    const submit = await screen.findByTestId(TEST_IDS.companies.submit);
    await waitFor(() => expect(submit).toBeEnabled());
    await user.click(submit);
    expect(submit).toBeDisabled();

    await user.click(screen.getByLabelText('Location'));
    await user.type(await screen.findByPlaceholderText('Search city or postcode…'), 'Ham');
    await user.click(await screen.findByText('Hamburg, Germany', { selector: 'button *, button' }));
    resolveFirst([BERLIN]);
    await waitFor(() => expect(submit).toBeEnabled());
    expect(search).not.toHaveBeenCalled();

    await user.click(submit);
    await waitFor(() => expect(search).toHaveBeenCalledTimes(1));
    expect(search.mock.calls[0]?.[0]).toMatchObject({ lat: 53.55, lon: 9.99 });
  });
});
