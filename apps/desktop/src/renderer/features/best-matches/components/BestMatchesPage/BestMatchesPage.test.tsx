/**
 * BestMatchesPage — the honest-empty-state branch (`hasEverRun`) and the
 * truncation / salary-caption copy, none of which are covered by
 * `useBestMatchActions`/`sortBestMatches`'s own unit tests.
 */

import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import type { Autopilot, AutopilotBestMatch } from '@ajh/shared';

vi.mock('@ajh/translations', () => ({
  useTranslation: () => ({
    t: (key: string, opts?: Record<string, unknown>) =>
      `${key}${opts ? `:${JSON.stringify(opts)}` : ''}`,
  }),
}));

vi.mock('@ajh/ui', () => ({
  Button: ({ children, onClick }: { children?: ReactNode; onClick?: () => void }) => (
    <button type="button" onClick={onClick}>
      {children}
    </button>
  ),
  ConfirmModal: () => null,
  cn: (...args: unknown[]) => args.filter(Boolean).join(' '),
  Dropdown: ({ 'aria-label': ariaLabel }: { 'aria-label'?: string }) => (
    <div role="group" aria-label={ariaLabel} />
  ),
  EmptyState: ({ title, description }: { title: string; description?: string }) => (
    <div data-testid="empty-state">
      <p>{title}</p>
      <p>{description}</p>
    </div>
  ),
  ErrorState: ({ title }: { title?: string }) => <div data-testid="error-state">{title}</div>,
  RowSkeleton: () => <div data-testid="row-skeleton" />,
}));

vi.mock('lucide-react', () => ({
  ArrowDownWideNarrow: () => null,
  RefreshCw: () => null,
  Sparkles: () => null,
}));

vi.mock('@/components/layout/PageShell', () => ({
  PageShell: ({ children, actions }: { children: ReactNode; actions?: ReactNode }) => (
    <div>
      {actions}
      {children}
    </div>
  ),
}));

vi.mock('@/components/job/BestMatchRow', () => ({
  BestMatchRow: ({ match }: { match: AutopilotBestMatch }) => (
    <div data-testid="best-match-row">{match.key}</div>
  ),
  DismissedBestMatchRow: () => <div data-testid="dismissed-row" />,
  UnavailableBestMatchRow: () => <div data-testid="unavailable-row" />,
}));

const mockHandlePrepare = vi.fn();
vi.mock('@/features/best-matches/lib/use-best-match-availability', () => ({
  useBestMatchAvailability: () => ({
    checking: new Set<string>(),
    warning: null,
    dismissWarning: vi.fn(),
    confirmPrepareAnyway: vi.fn(),
    handleCheck: vi.fn(),
    handlePrepare: mockHandlePrepare,
    withVerdict: (m: AutopilotBestMatch) => m,
    isUnavailable: () => false,
  }),
}));

const mockHandleView = vi.fn();
const mockHandleSave = vi.fn();
const mockHandleApply = vi.fn();
const mockHandleDismiss = vi.fn();
const mockUndoDismiss = vi.fn();

vi.mock('@/hooks/use-best-match-actions', () => ({
  useBestMatchActions: () => ({
    dismissedKeys: new Set<string>(),
    handleView: mockHandleView,
    handleSave: mockHandleSave,
    handleApply: mockHandleApply,
    handleDismiss: mockHandleDismiss,
    undoDismiss: mockUndoDismiss,
  }),
}));

let mockBestMatchesData:
  { matches: AutopilotBestMatch[]; total: number; autopilotCount: number } | undefined;
const mockRefetch = vi.fn();
let mockBestMatchesLoading = false;
let mockBestMatchesError = false;
let mockAutopilots: Autopilot[] = [];
let mockDocs: unknown[] = [];

vi.mock('@/services', () => ({
  useBestMatches: () => ({
    data: mockBestMatchesData,
    isLoading: mockBestMatchesLoading,
    isError: mockBestMatchesError,
    isFetching: false,
    refetch: mockRefetch,
  }),
  useAutopilots: () => ({ data: mockAutopilots }),
  useDocuments: () => ({ data: mockDocs }),
}));

import { useSessionStore } from '@/store/session-store';

import { BestMatchesPage } from './index';

function makeMatch(overrides: Partial<AutopilotBestMatch> = {}): AutopilotBestMatch {
  return {
    key: 'k1',
    title: 'Engineer',
    company: 'Acme',
    url: 'https://example.com/1',
    score: 80,
    scoreSource: 'combined',
    foundAt: 0,
    sources: [],
    ...overrides,
  };
}

function makeAutopilot(overrides: Partial<Autopilot> = {}): Autopilot {
  return {
    _id: 'ap-1',
    name: 'Berlin roles',
    status: 'active',
    target: { boards: ['linkedin'], queries: ['engineer'], locations: [], pages: 1 },
    filter: { minMatchScore: 0 },
    schedule: 'daily',
    totalFound: 0,
    totalApplied: 0,
    createdAt: 0,
    updatedAt: 0,
    ...overrides,
  };
}

describe('BestMatchesPage — empty states', () => {
  it('shows the "no autopilot has run" message when no autopilot has ever run', () => {
    mockBestMatchesData = { matches: [], total: 0, autopilotCount: 0 };
    mockAutopilots = [makeAutopilot({ lastRunAt: undefined })];

    render(<BestMatchesPage />);

    expect(screen.getByText('bestMatches.empty.noRuns.title')).toBeInTheDocument();
  });

  it('shows the "nothing cleared the bar" message when autopilots HAVE run but nothing qualified', () => {
    mockBestMatchesData = { matches: [], total: 0, autopilotCount: 0 };
    mockAutopilots = [makeAutopilot({ lastRunAt: Date.now() })];

    render(<BestMatchesPage />);

    expect(screen.getByText('bestMatches.empty.noneQualified.title')).toBeInTheDocument();
  });

  it('shows the "no autopilot has run" message when there are no autopilots at all', () => {
    mockBestMatchesData = { matches: [], total: 0, autopilotCount: 0 };
    mockAutopilots = [];

    render(<BestMatchesPage />);

    expect(screen.getByText('bestMatches.empty.noRuns.title')).toBeInTheDocument();
  });
});

describe('BestMatchesPage — truncation + salary caption', () => {
  it('shows the truncated notice only when total exceeds matches.length', () => {
    mockBestMatchesData = { matches: [makeMatch()], total: 5, autopilotCount: 1 };
    mockAutopilots = [makeAutopilot({ lastRunAt: Date.now() })];

    render(<BestMatchesPage />);

    expect(screen.getByText(/bestMatches\.truncated/)).toBeInTheDocument();
  });

  it('does NOT show the truncated notice when total equals matches.length', () => {
    mockBestMatchesData = { matches: [makeMatch()], total: 1, autopilotCount: 1 };
    mockAutopilots = [makeAutopilot({ lastRunAt: Date.now() })];

    render(<BestMatchesPage />);

    expect(screen.queryByText(/bestMatches\.truncated/)).not.toBeInTheDocument();
  });

  it('renders one row per match when matches exist', () => {
    mockBestMatchesData = {
      matches: [makeMatch({ key: 'a' }), makeMatch({ key: 'b' })],
      total: 2,
      autopilotCount: 1,
    };
    mockAutopilots = [makeAutopilot({ lastRunAt: Date.now() })];

    render(<BestMatchesPage />);

    expect(screen.getAllByTestId('best-match-row')).toHaveLength(2);
  });
});

describe('BestMatchesPage — loading / error', () => {
  it('renders skeletons while loading', () => {
    mockBestMatchesLoading = true;
    mockBestMatchesError = false;
    mockBestMatchesData = undefined;
    mockAutopilots = [];

    render(<BestMatchesPage />);

    expect(screen.getAllByTestId('row-skeleton').length).toBeGreaterThan(0);
    mockBestMatchesLoading = false;
  });

  it('renders the error state when the query fails', () => {
    mockBestMatchesLoading = false;
    mockBestMatchesError = true;
    mockBestMatchesData = undefined;
    mockAutopilots = [];

    render(<BestMatchesPage />);

    expect(screen.getByTestId('error-state')).toBeInTheDocument();
    mockBestMatchesError = false;
  });
});

describe('BestMatchesPage — frozen batch (#1449)', () => {
  it('shows backend-total counts so a reviewed page is never read as a fully vetted pool', () => {
    mockBestMatchesData = { matches: [makeMatch()], total: 357, autopilotCount: 1 };
    mockAutopilots = [makeAutopilot({ lastRunAt: Date.now() })];

    render(<BestMatchesPage />);

    expect(screen.getByText(/bestMatches\.counts.*"reviewed":0.*"left":357/)).toBeInTheDocument();
    expect(screen.getByText('bestMatches.nextBatch')).toBeInTheDocument();
  });

  it('keeps the displayed batch when a background refetch returns different rows', () => {
    mockBestMatchesData = {
      matches: [makeMatch({ key: 'a' }), makeMatch({ key: 'b' })],
      total: 2,
      autopilotCount: 1,
    };
    mockAutopilots = [makeAutopilot({ lastRunAt: Date.now() })];
    const { rerender } = render(<BestMatchesPage />);

    mockBestMatchesData = {
      matches: [makeMatch({ key: 'c' }), makeMatch({ key: 'b' })],
      total: 2,
      autopilotCount: 1,
    };
    rerender(<BestMatchesPage />);

    expect(screen.getAllByTestId('best-match-row').map((r) => r.textContent)).toEqual(['a', 'b']);
  });
});

describe('BestMatchesPage — role filter', () => {
  const doc = (id: string, title: string) => ({
    _id: id,
    title,
    isBase: true,
    isDefault: false,
    createdAt: 1,
  });
  const rows = () => [
    makeMatch({ key: 'a', baseResumeId: 'r1', baseResumeTitle: 'Fullstack' }),
    makeMatch({ key: 'b', baseResumeId: 'r2', baseResumeTitle: 'Data' }),
  ];

  beforeEach(() => {
    useSessionStore.setState((s) => ({ autopilot: { ...s.autopilot, roleFilter: null } }));
    mockAutopilots = [makeAutopilot({ lastRunAt: Date.now() })];
    mockBestMatchesData = { matches: rows(), total: 2, autopilotCount: 1 };
  });

  it('hides rows of a deselected role and shows them again on re-select', async () => {
    mockDocs = [doc('r1', 'Fullstack'), doc('r2', 'Data')];
    const user = userEvent.setup();
    render(<BestMatchesPage />);
    expect(screen.getAllByTestId('best-match-row')).toHaveLength(2);

    await user.click(screen.getByRole('button', { name: 'Data' }));
    expect(screen.getAllByTestId('best-match-row').map((r) => r.textContent)).toEqual(['a']);

    await user.click(screen.getByRole('button', { name: 'Data' }));
    expect(screen.getAllByTestId('best-match-row')).toHaveLength(2);
  });

  it('shows an empty state, keeps the filter and counts when the filter hides every row', () => {
    mockDocs = [doc('r1', 'Fullstack'), doc('r2', 'Data')];
    mockBestMatchesData = {
      matches: [makeMatch({ key: 'b', baseResumeId: 'r2', baseResumeTitle: 'Data' })],
      total: 1,
      autopilotCount: 1,
    };
    useSessionStore.setState((s) => ({ autopilot: { ...s.autopilot, roleFilter: ['r1'] } }));
    render(<BestMatchesPage />);
    expect(screen.queryAllByTestId('best-match-row')).toHaveLength(0);
    expect(screen.getByText('bestMatches.empty.noRoleMatches.title')).toBeInTheDocument();
    expect(screen.getByText(/bestMatches\.counts/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Fullstack' })).toBeInTheDocument();
  });

  it('hides the filter with fewer than two base résumés', () => {
    mockDocs = [doc('r1', 'Fullstack')];
    render(<BestMatchesPage />);
    expect(screen.queryByRole('group', { name: 'autopilot.roleFilter.label' })).toBeNull();
    expect(screen.getAllByTestId('best-match-row')).toHaveLength(2);
  });
});
