/**
 * ScrapeForm — several titles x locations in one run (#1649).
 *
 * Pins: the titles field is a chip input, the pair cap blocks Start with an
 * inline error, and a typed-but-unentered title is committed on submit so a
 * single-title user sees no behaviour change.
 */
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { MAX_SEARCH_PAIRS } from '@ajh/shared';
import { TEST_IDS } from '@ajh/test-ids';

import type { ScrapeFormState } from './constants';

vi.mock('@/services/use-boards', () => ({
  useBoardsCatalog: () => ({ data: [], isLoading: false, isSuccess: true }),
  useBoardStatuses: () => ({ results: [], anyConnected: false }),
}));
vi.mock('@/services/use-ai-provider', () => ({
  useHasProviderKey: () => ({ data: { has: true } }),
}));
vi.mock('./ScrapeFilters', () => ({ ScrapeFilters: () => null }));
vi.mock('@ajh/translations', () => ({
  useTranslation: () => ({
    t: (k: string, p?: Record<string, string | number>) =>
      p
        ? `${k}|${Object.entries(p)
            .map(([a, b]) => `${a}=${b}`)
            .join(',')}`
        : k,
  }),
}));

import { ScrapeForm } from './index';

const BASE: ScrapeFormState = {
  boards: ['aggregator'],
  queries: [],
  locations: [],
  radiusKm: 0,
  amount: 25,
  dateFilter: '',
  companies: [],
  workTypes: [],
};

const places = (n: number) => Array.from({ length: n }, (_, i) => ({ location: `City ${i}` }));
const titles = (n: number) => Array.from({ length: n }, (_, i) => `Title ${i}`);

function Harness({ initial, onStart }: { initial: Partial<ScrapeFormState>; onStart: () => void }) {
  const [form, setForm] = useState<ScrapeFormState>({ ...BASE, ...initial });
  return (
    <ScrapeForm
      show
      form={form}
      scraping={false}
      scrapeOutcome={null}
      onToggle={vi.fn()}
      onFormChange={(u) => setForm((f) => ({ ...f, ...u }))}
      onStart={onStart}
      onCancel={vi.fn()}
      onGeocode={async () => []}
    />
  );
}

const start = () => screen.getByTestId(TEST_IDS.jobs.scrapeStartButton);

describe('ScrapeForm — multi-search', () => {
  it('shows the search count once more than one search will run', () => {
    render(<Harness initial={{ queries: titles(3), locations: places(2) }} onStart={vi.fn()} />);
    expect(screen.getByRole('status')).toHaveTextContent('common.searchCount|count=6');
    expect(start()).toBeEnabled();
  });

  it('shows no count line for a single title and no location', () => {
    render(<Harness initial={{ queries: ['a'] }} onStart={vi.fn()} />);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('blocks Start with an inline error above the pair cap', () => {
    // 5 titles x 3 places = 15 > 12
    render(<Harness initial={{ queries: titles(5), locations: places(3) }} onStart={vi.fn()} />);
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(`count=15,max=${MAX_SEARCH_PAIRS}`);
    expect(start()).toBeDisabled();
    expect(start()).toHaveAttribute('aria-describedby', 'scrape-pairs-note');
  });

  it('allows exactly the cap', () => {
    render(<Harness initial={{ queries: titles(4), locations: places(3) }} onStart={vi.fn()} />);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(start()).toBeEnabled();
  });

  it('counts a pending typed title toward the cap', async () => {
    const user = userEvent.setup();
    // 4 titles x 3 places = 12 (ok); one more typed title makes 15.
    render(<Harness initial={{ queries: titles(4), locations: places(3) }} onStart={vi.fn()} />);
    await user.type(screen.getByRole('textbox', { name: 'jobs.queryPlaceholder' }), 'Extra');
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(start()).toBeDisabled();
  });

  it('enables Start for a typed-but-unentered title and commits it on submit', async () => {
    const user = userEvent.setup();
    const onStart = vi.fn();
    render(<Harness initial={{}} onStart={onStart} />);
    expect(start()).toBeDisabled();
    await user.type(screen.getByRole('textbox', { name: 'jobs.queryPlaceholder' }), ' Rust Dev ');
    await user.click(start());
    expect(onStart).toHaveBeenCalledWith({ queries: ['Rust Dev'] });
  });

  it('passes nothing extra when every title is already a chip', async () => {
    const user = userEvent.setup();
    const onStart = vi.fn();
    render(<Harness initial={{ queries: ['a', 'b'] }} onStart={onStart} />);
    await user.click(start());
    expect(onStart).toHaveBeenCalledWith(undefined);
  });

  it('Enter in the empty title field starts, Enter with text adds a chip instead', async () => {
    const user = userEvent.setup();
    const onStart = vi.fn();
    render(<Harness initial={{ queries: ['a'] }} onStart={onStart} />);
    const box = screen.getByRole('textbox', { name: 'jobs.queryPlaceholder' });
    await user.type(box, 'b{Enter}');
    expect(onStart).not.toHaveBeenCalled();
    expect(screen.getByText('b')).toBeInTheDocument();
    await user.type(box, '{Enter}');
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it('Enter on the empty title field does NOT start above the pair cap (4 x 4 = 16)', async () => {
    const user = userEvent.setup();
    const onStart = vi.fn();
    render(<Harness initial={{ queries: titles(4), locations: places(4) }} onStart={onStart} />);
    expect(start()).toBeDisabled();
    await user.type(screen.getByRole('textbox', { name: 'jobs.queryPlaceholder' }), '{Enter}');
    expect(onStart).not.toHaveBeenCalled();
  });

  it('Enter at exactly the cap (4 x 3 = 12) still starts', async () => {
    const user = userEvent.setup();
    const onStart = vi.fn();
    render(<Harness initial={{ queries: titles(4), locations: places(3) }} onStart={onStart} />);
    await user.type(screen.getByRole('textbox', { name: 'jobs.queryPlaceholder' }), '{Enter}');
    expect(onStart).toHaveBeenCalledTimes(1);
  });
});
