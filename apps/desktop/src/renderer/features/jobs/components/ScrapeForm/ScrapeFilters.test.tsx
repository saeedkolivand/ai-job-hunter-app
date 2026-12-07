/**
 * ScrapeFilters — locations: chips own their picked-suggestion payload.
 *
 * Each picked place keeps its own `countryCode`; the single-place coordinates
 * are only kept while exactly one place is set (several places must not carry
 * a stale lat/lon pair into the same `LocationSpec`). The real geocode-backed
 * picker is driven through a stubbed `onGeocode`.
 */
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import type { ScrapeFormState } from './constants';

// i18n: identity t() so labels are stable keys.
vi.mock('@ajh/translations', () => ({
  useTranslation: () => ({ t: (k: string) => k }),
}));

const HAMBURG = { display: 'Hamburg, Germany', countryCode: 'DE', lat: 53.55, lon: 9.99 };

import { ScrapeFilters } from './ScrapeFilters';

function buildForm(overrides: Partial<ScrapeFormState> = {}): ScrapeFormState {
  return {
    boards: ['aggregator'],
    queries: [],
    locations: [{ location: 'Berlin, Germany', countryCode: 'DE' }],
    latitude: 52.52,
    longitude: 13.4,
    radiusKm: 0,
    amount: 25,
    dateFilter: '',
    companies: [],
    workTypes: [],
    ...overrides,
  };
}

function renderFilters(onFormChange = vi.fn(), form = buildForm()) {
  render(
    <ScrapeFilters
      form={form}
      scraping={false}
      boardConnected={false}
      onFormChange={onFormChange}
      onGeocode={() => Promise.resolve([HAMBURG])}
    />
  );
  return onFormChange;
}

async function pickHamburg() {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: /jobs\.locationPlaceholder/ }));
  await user.type(await screen.findByPlaceholderText('Search city or postcode…'), 'Ham');
  await user.click(await screen.findByText('Hamburg, Germany'));
}

describe('ScrapeFilters — locations', () => {
  it('appends a picked place with its countryCode and keeps coordinates only for the first', async () => {
    const onFormChange = renderFilters(vi.fn(), buildForm({ locations: [], latitude: undefined }));

    await pickHamburg();

    expect(onFormChange.mock.calls[0]?.[0]).toEqual({
      locations: [{ location: 'Hamburg, Germany', countryCode: 'DE' }],
    });
    expect(onFormChange.mock.calls.at(-1)?.[0]).toEqual({ latitude: 53.55, longitude: 9.99 });
  });

  it('does not capture coordinates for a second place', async () => {
    const onFormChange = renderFilters();

    await pickHamburg();

    // Only the list changes, and the stale single-place coordinates are cleared.
    expect(onFormChange).toHaveBeenCalledTimes(1);
    expect(onFormChange).toHaveBeenCalledWith({
      locations: [
        { location: 'Berlin, Germany', countryCode: 'DE' },
        { location: 'Hamburg, Germany', countryCode: 'DE' },
      ],
      latitude: undefined,
      longitude: undefined,
    });
  });

  it('removing a place clears the list and the coordinates', () => {
    const onFormChange = renderFilters();

    fireEvent.click(screen.getByRole('button', { name: 'common.removeItem' }));

    expect(onFormChange).toHaveBeenCalledWith({
      locations: [],
      latitude: undefined,
      longitude: undefined,
    });
  });
});

describe('ScrapeFilters — work type multi-select', () => {
  async function renderAdvanced(form = buildForm(), scraping = false) {
    const onFormChange = vi.fn();
    render(
      <ScrapeFilters
        form={form}
        scraping={scraping}
        boardConnected={false}
        onFormChange={onFormChange}
        onGeocode={() => Promise.resolve([])}
      />
    );
    const user = userEvent.setup();
    await user.click(screen.getByText('jobs.advanced'));
    return { onFormChange, user };
  }

  it('renders a role="group" with three unpressed options when workTypes is empty', async () => {
    await renderAdvanced();

    const group = screen.getByRole('group', { name: 'jobs.workType.label' });
    const buttons = within(group).getAllByRole('button');
    expect(buttons).toHaveLength(3);
    for (const btn of buttons) {
      expect(btn).toHaveAttribute('aria-pressed', 'false');
    }
  });

  it('adds an option to workTypes on click (set, not radio)', async () => {
    const { onFormChange, user } = await renderAdvanced(buildForm({ workTypes: [] }));

    await user.click(screen.getByRole('button', { name: 'jobs.workType.remote' }));

    expect(onFormChange).toHaveBeenCalledWith({ workTypes: ['remote'] });
  });

  it('removes an already-selected option on a second click', async () => {
    const { onFormChange, user } = await renderAdvanced(
      buildForm({ workTypes: ['remote', 'hybrid'] })
    );

    await user.click(screen.getByRole('button', { name: 'jobs.workType.remote' }));

    expect(onFormChange).toHaveBeenCalledWith({ workTypes: ['hybrid'] });
  });

  it('reflects a persisted selection as aria-pressed="true"', async () => {
    await renderAdvanced(buildForm({ workTypes: ['hybrid'] }));

    expect(screen.getByRole('button', { name: 'jobs.workType.hybrid' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(screen.getByRole('button', { name: 'jobs.workType.remote' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
  });

  it('disables every option while scraping', async () => {
    await renderAdvanced(buildForm({ workTypes: [] }), true);

    const group = screen.getByRole('group', { name: 'jobs.workType.label' });
    for (const btn of within(group).getAllByRole('button')) {
      expect(btn).toBeDisabled();
    }
  });

  it('shows visible "any" microcopy next to the label when the set is empty', async () => {
    await renderAdvanced(buildForm({ workTypes: [] }));
    expect(screen.getByText('· jobs.workType.any')).toBeInTheDocument();
  });

  it('hides the "any" microcopy once at least one work type is picked', async () => {
    await renderAdvanced(buildForm({ workTypes: ['remote'] }));
    expect(screen.queryByText('· jobs.workType.any')).toBeNull();
  });

  it('every option is an independent tab stop — no roving tabindex for a 3-item set', async () => {
    await renderAdvanced();

    const group = screen.getByRole('group', { name: 'jobs.workType.label' });
    // Roving tabindex would set explicit tabIndex={-1}/{0} attributes; a plain
    // tab stop leaves the native button default (no `tabindex` attribute at
    // all), so every option in a 3-item set is independently Tab-reachable.
    for (const btn of within(group).getAllByRole('button')) {
      expect(btn).not.toHaveAttribute('tabindex');
    }
  });
});
