import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { TEST_IDS } from '@ajh/test-ids';

import { SPLIT_DEFAULT_PX, SPLIT_MAX_PX, VIEW_MODE_STORAGE_KEY } from '../constants';
import {
  COMPANIES_SEARCH_INITIAL,
  useCompaniesSearchStore,
} from '../hooks/useCompaniesSearchStore';
import { COMPANIES, renderPage } from './test-harness';

const navigate = vi.hoisted(() => vi.fn());
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => navigate }));

// The real map is covered in CompaniesMap.test.tsx; this stub exposes the callbacks the page wires.
vi.mock('./CompaniesMap', () => ({
  default: (p: {
    companies: { name: string; category: string }[];
    categories: { keyOf: (c: unknown) => string };
    hovered: { index: number | null };
    selected: { index: number | null };
    onHover: (i: number | null, from: 'map') => void;
    onSelect: (i: number, from: 'map') => void;
    onToggleCategory: (key: string) => void;
    onSearchArea: (lat: number, lon: number) => void;
    visibleCount: number;
  }) => (
    <div data-testid="companies-map">
      <output data-testid="visible-count">{p.visibleCount}</output>
      <output data-testid="map-hovered">{String(p.hovered.index)}</output>
      <output data-testid="map-selected">{String(p.selected.index)}</output>
      <button type="button" onClick={() => p.onHover(1, 'map')}>
        hover-pin-2
      </button>
      <button type="button" onClick={() => p.onSelect(1, 'map')}>
        click-pin-2
      </button>
      <button type="button" onClick={() => p.onToggleCategory(p.categories.keyOf(p.companies[0]))}>
        toggle-category
      </button>
      <button type="button" onClick={() => p.onSearchArea(10.5, 20.5)}>
        search-area
      </button>
    </div>
  ),
}));

const search = vi.fn();

beforeEach(() => {
  search.mockReset().mockResolvedValue({ companies: COMPANIES, limited: false });
  localStorage.clear();
  localStorage.setItem(VIEW_MODE_STORAGE_KEY, 'map');
  useCompaniesSearchStore.setState({
    ...COMPANIES_SEARCH_INITIAL,
    submitted: { lat: 52.52, lon: 13.4, radiusKm: 10, category: 'software', label: 'Berlin' },
  });
});

/** Narrow an indexed/queried value that must exist. */
function must<T>(v: T | null | undefined): T {
  if (v == null) throw new Error('expected a value');
  return v;
}

const rows = () => screen.findAllByTestId(TEST_IDS.companies.row);

describe('CompaniesPage split view', () => {
  it('selects a card on click and on Enter, and mirrors it to the map', async () => {
    const user = userEvent.setup();
    renderPage({ 'nearbyCompanies.search': search });
    const [first, second] = await rows();
    await user.click(must(first));
    expect(first).toHaveAttribute('aria-current', 'true');
    expect(screen.getByTestId('map-selected')).toHaveTextContent('0');
    // Selection is a real, named button inside the card (keyboard: Tab to it, Enter/Space).
    const nameButton = within(must(second)).getByRole('button', { name: /^Alpha GmbH$/ });
    nameButton.focus();
    await user.keyboard('{Enter}');
    expect(second).toHaveAttribute('aria-current', 'true');
    expect(first).not.toHaveAttribute('aria-current');
  });

  it('keeps the map highlight while the card is focused, even after the pointer leaves', async () => {
    renderPage({ 'nearbyCompanies.search': search });
    const [first] = await rows();
    const button = within(must(first)).getByRole('button', { name: /^Zeta Systems$/ });
    fireEvent.mouseEnter(must(first));
    button.focus();
    fireEvent.mouseLeave(must(first));
    expect(screen.getByTestId('map-hovered')).toHaveTextContent('0');
    fireEvent.blur(button);
    expect(screen.getByTestId('map-hovered')).toHaveTextContent('null');
  });

  it('does not select when a button inside the card is clicked', async () => {
    const user = userEvent.setup();
    renderPage({ 'nearbyCompanies.search': search });
    const [first] = await rows();
    await user.click(
      must(must(first).querySelector<HTMLElement>('[data-testid="companies-search-jobs"]'))
    );
    expect(first).not.toHaveAttribute('aria-current');
    expect(screen.getByTestId('map-selected')).toHaveTextContent('null');
  });

  it('hover/focus on a card and on a pin are mirrored (focus == hover)', async () => {
    const user = userEvent.setup();
    renderPage({ 'nearbyCompanies.search': search });
    const [first, second] = await rows();
    fireEvent.mouseEnter(must(first));
    expect(screen.getByTestId('map-hovered')).toHaveTextContent('0');
    fireEvent.mouseLeave(must(first));
    expect(screen.getByTestId('map-hovered')).toHaveTextContent('null');
    await user.click(screen.getByRole('button', { name: 'hover-pin-2' }));
    expect(must(second).className).toContain('-translate-y-px');
    expect(must(first).className).not.toContain('-translate-y-px');
  });

  it('pin hover never scrolls the list; pin click centres its card in the list box only', async () => {
    const user = userEvent.setup();
    const pageScroll = vi.fn();
    Element.prototype.scrollIntoView = pageScroll;
    renderPage({ 'nearbyCompanies.search': search });
    const [, second] = await rows();
    const box = screen.getByTestId(TEST_IDS.companies.list).parentElement as HTMLElement;
    Object.defineProperty(must(second), 'offsetTop', { value: 200 });
    await user.click(screen.getByRole('button', { name: 'hover-pin-2' }));
    expect(box.scrollTop).toBe(0);
    await user.click(screen.getByRole('button', { name: 'click-pin-2' }));
    await waitFor(() => expect(box.scrollTop).toBe(200));
    expect(pageScroll).not.toHaveBeenCalled();
  });

  it('hides a legend-toggled category from the list and says so when nothing is left', async () => {
    const user = userEvent.setup();
    renderPage({ 'nearbyCompanies.search': search });
    await rows();
    await user.click(screen.getByRole('button', { name: 'toggle-category' }));
    expect(screen.queryAllByTestId(TEST_IDS.companies.row)).toHaveLength(0);
    expect(screen.getByText(/No companies match the current map view/)).toBeInTheDocument();
    expect(screen.getByTestId('visible-count')).toHaveTextContent('0');
  });

  it('re-runs the search at the map centre with the same radius and category', async () => {
    const user = userEvent.setup();
    renderPage({ 'nearbyCompanies.search': search });
    await rows();
    await user.click(screen.getByRole('button', { name: 'search-area' }));
    await waitFor(() =>
      expect(search).toHaveBeenLastCalledWith({
        lat: 10.5,
        lon: 20.5,
        radiusKm: 10,
        category: 'software',
      })
    );
  });

  it('resizes the list pane with the keyboard, clamps it and resets on double-click', async () => {
    const user = userEvent.setup();
    renderPage({ 'nearbyCompanies.search': search });
    await rows();
    const sep = screen.getByRole('separator');
    expect(sep).toHaveAttribute('aria-valuenow', String(SPLIT_DEFAULT_PX));
    sep.focus();
    await user.keyboard('{ArrowRight}');
    expect(sep).toHaveAttribute('aria-valuenow', String(SPLIT_DEFAULT_PX + 24));
    expect(localStorage.getItem('ajh.companies.splitWidth')).toBe(String(SPLIT_DEFAULT_PX + 24));
    for (let i = 0; i < 40; i++) await user.keyboard('{ArrowRight}');
    expect(sep).toHaveAttribute('aria-valuenow', String(SPLIT_MAX_PX));
    fireEvent.doubleClick(sep);
    expect(sep).toHaveAttribute('aria-valuenow', String(SPLIT_DEFAULT_PX));
  });
});
