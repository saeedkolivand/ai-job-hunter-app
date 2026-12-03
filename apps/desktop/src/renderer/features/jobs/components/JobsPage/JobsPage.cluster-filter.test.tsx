/**
 * JobsPage — cross-board cluster + agency filtering (ADR-029).
 *
 * Exercises the `filtered` memo via the `filtered` list JobsPage forwards to
 * JobsResults (the same capture seam the sort tests use):
 *   - clusterCanonical === false rows are hidden (collapsed into the canonical).
 *   - Unannotated rows (no cluster fields) always show.
 *   - `hideAgency` (session state) removes isAgency rows.
 *   - The hide-agency toggle writes hideAgency into the session store.
 *
 * The session store is the REAL one (it owns scrape bookkeeping the page reads
 * back synchronously), seeded per test. All heavy dependencies are
 * module-mocked. `mergePostings` is real — fixtures use distinct urls/ids so
 * nothing collapses at the stage-1 dedup.
 */

import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { TEST_IDS } from '@ajh/test-ids';

// usePostings container + captured `filtered` forwarded to JobsResults.
const postingsContainer: { data: Array<Record<string, unknown>> } = { data: [] };
const resultsProps = { filtered: undefined as unknown };

vi.mock('@/features/jobs/hooks/useScraping', () => ({
  useScraping: () => ({
    scraping: false,
    scrapeOutcome: null,
    livePostings: [],
    setLivePostings: vi.fn(),
    startScrape: vi.fn(),
    cancelScrape: vi.fn(),
    noteScrapeFinished: vi.fn(),
  }),
}));

vi.mock('@/features/jobs/hooks/usePostingsSearch', () => ({
  usePostingsSearch: () => ({
    state: 'idle',
    result: null,
    committedQuery: '',
    search: vi.fn(),
    retry: vi.fn(),
    clear: vi.fn(),
    enableSemanticRanking: vi.fn(),
  }),
}));

vi.mock('@/services', () => ({
  usePostings: () => postingsContainer,
  useClearPostings: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useInvalidatePostings: () => vi.fn(),
  useJobPreferences: () => ({ data: undefined }),
  useGeocodeSuggest: () => vi.fn().mockResolvedValue([]),
  useJobEvents: () => {},
}));

vi.mock('@/hooks/useDefaultResumeId', () => ({ useDefaultResumeId: () => null }));

vi.mock('@/hooks/use-format-relative-time', () => ({
  useFormatRelativeTime: () => (ts: number) => String(ts),
}));

vi.mock('@/components/layout/PageTransition', () => ({
  PageTransition: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('@/features/jobs/components/JobsResults', () => ({
  JobsResults: ({ filtered }: { filtered?: unknown }) => {
    resultsProps.filtered = filtered;
    return <div data-testid={TEST_IDS.jobs.jobsResults} />;
  },
}));

vi.mock('@/components/scrape/BoardSummaryChips', () => ({
  BoardSummaryChips: () => null,
  sanitizeReason: (raw: string) => raw,
}));

vi.mock('@/features/jobs/components/ScrapeForm', () => ({
  ScrapeForm: () => null,
}));

vi.mock('@/features/jobs/providers', () => ({
  MatchScoresProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('@ajh/translations', () => ({
  useTranslation: () => ({ t: (k: string) => k }),
}));

vi.mock('@ajh/ui', () => {
  const Tag = Object.assign(({ children }: { children: ReactNode }) => <span>{children}</span>, {
    CheckableTag: ({
      children,
      checked,
      onChange,
    }: {
      children: ReactNode;
      checked: boolean;
      onChange?: (v: boolean) => void;
    }) => (
      <button type="button" aria-pressed={checked} onClick={() => onChange?.(!checked)}>
        {children}
      </button>
    ),
  });
  return {
    Button: ({ children, onClick }: { children: ReactNode; onClick?: () => void }) => (
      <div role="button" onClick={onClick}>
        {children}
      </div>
    ),
    ConfirmModal: () => null,
    Drawer: ({ open, children }: { open: boolean; children: ReactNode }) =>
      open ? <div role="dialog">{children}</div> : null,
    Dropdown: () => null,
    Input: () => null,
    SegmentedControl: () => null,
    Tag,
    useNotification: () => ({ success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() }),
  };
});

import { makeJobsDefaults, useSessionStore } from '@/store/session-store';

import { JobsPage } from './index';

/** Drive the agency filter through the real store (no re-render needed: the
 *  page subscribes to it, and these tests set it before rendering). */
function setHideAgency(hideAgency: boolean) {
  useSessionStore.setState((s) => ({ jobs: { ...s.jobs, hideAgency } }));
}

function post(id: string, extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id,
    source: 'linkedin',
    externalId: id,
    url: `https://example.com/${id}`,
    title: `Role ${id}`,
    company: 'Acme',
    description: '',
    postedAt: 1000,
    capturedAt: 0,
    ...extra,
  };
}

function filteredIds(): string[] {
  return (resultsProps.filtered as Array<{ id: string }>).map((p) => p.id);
}

beforeEach(() => {
  useSessionStore.setState({ jobs: { ...makeJobsDefaults(), viewMode: 'list' } });
  resultsProps.filtered = undefined;
  postingsContainer.data = [
    post('canonical', { clusterId: 'canonical', clusterCanonical: true }),
    post('collapsed', { clusterId: 'canonical', clusterCanonical: false }),
    post('unannotated'),
    post('agency', { clusterId: 'agency', clusterCanonical: true, isAgency: true }),
  ];
});

describe('JobsPage — cross-board cluster filter', () => {
  it('hides clusterCanonical=false rows but keeps canonical + unannotated', () => {
    render(<JobsPage />);
    const ids = new Set(filteredIds());
    expect(ids.has('canonical')).toBe(true);
    expect(ids.has('unannotated')).toBe(true);
    expect(ids.has('collapsed')).toBe(false);
  });

  it('shows agency rows when hideAgency is false', () => {
    render(<JobsPage />);
    expect(new Set(filteredIds()).has('agency')).toBe(true);
  });

  it('hides agency rows when hideAgency is true (canonical/unannotated still shown)', () => {
    setHideAgency(true);
    render(<JobsPage />);
    const ids = new Set(filteredIds());
    expect(ids.has('agency')).toBe(false);
    expect(ids.has('canonical')).toBe(true);
    expect(ids.has('unannotated')).toBe(true);
    expect(ids.has('collapsed')).toBe(false);
  });

  it('count denominator is the distinct (cluster-collapsed) base, not raw postings', () => {
    // 4 postings, 1 non-canonical collapsed → distinct base = 3. The "N / M" count
    // only shows when filtering hides rows, so hide agency to expose it: 2 / 3.
    setHideAgency(true);
    render(<JobsPage />);
    expect(screen.getByText('2 / 3')).toBeInTheDocument();
  });

  it('hideAgency reduces only the numerator against the distinct denominator', () => {
    setHideAgency(true);
    render(<JobsPage />);
    // Agency hidden → 2 visible; denominator stays the distinct base of 3.
    expect(screen.getByText('2 / 3')).toBeInTheDocument();
  });

  it('the hide-agency toggle writes hideAgency into the session store', async () => {
    const user = userEvent.setup();
    render(<JobsPage />);
    await act(async () => {
      await user.click(screen.getByRole('button', { name: /^jobs\.commandBar\.filters/ }));
    });
    const toggle = within(screen.getByTestId(TEST_IDS.jobs.hideAgencyToggle)).getByRole('button');
    await act(async () => {
      await user.click(toggle);
    });
    expect(useSessionStore.getState().jobs.hideAgency).toBe(true);
  });
});
