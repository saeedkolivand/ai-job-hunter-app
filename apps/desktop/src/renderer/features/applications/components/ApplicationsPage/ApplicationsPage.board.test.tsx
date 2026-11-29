/**
 * ApplicationsPage — List / Board view toggle.
 *
 * The real ApplicationBoard and toolbar render; only the data hook, the
 * ApplicationRow (not under test) and page chrome are stubbed.
 */

import type React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

import type { Application } from '@ajh/shared';
import { TEST_IDS } from '@ajh/test-ids';

import { makeApplication as makeApp } from '@/features/applications/lib/test-fixtures';
import { useSessionStore } from '@/store/session-store';

import { ApplicationsPage } from './index';

vi.mock('@ajh/translations', () => ({
  useTranslation: () => ({
    t: (key: string, opts?: Record<string, unknown>) =>
      opts ? `${key}:${Object.values(opts).join('|')}` : key,
  }),
}));

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }));
vi.mock('@/routes/applications.index', () => ({ Route: { useSearch: () => ({}) } }));

const mockUseApplications = vi.fn();
vi.mock('@/services/use-applications', () => ({
  useApplications: () => mockUseApplications(),
  useSetApplicationStatus: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/features/applications/components/ApplicationRow', () => ({
  ApplicationRow: ({ application }: { application: Application }) => (
    <div data-testid={TEST_IDS.applications.row}>{application.title}</div>
  ),
}));
vi.mock('@/features/applications/components/TrackJobModal', () => ({ TrackJobModal: () => null }));
vi.mock('@/components/layout/PageShell', () => ({
  PageShell: ({ children, actions }: { children: React.ReactNode; actions?: React.ReactNode }) => (
    <div>
      {actions}
      {children}
    </div>
  ),
}));

const APPS = [
  makeApp({ id: 'a1', status: 'applied', title: 'Alpha Role', company: 'Alpha' }),
  makeApp({ id: 'a2', status: 'saved', title: 'Beta Role', company: 'Beta' }),
];

const boardCards = () => document.querySelectorAll('[data-board-card]');

beforeEach(() => {
  useSessionStore.setState((s) => ({
    applications: {
      ...s.applications,
      collapsedSections: [],
      filter: '',
      stageGroup: null,
      sort: 'updated',
      view: 'list',
    },
  }));
  mockUseApplications.mockReturnValue({ data: APPS, isLoading: false, isError: false });
});

describe('ApplicationsPage — board view', () => {
  it('defaults to the list and switches to the board and back', () => {
    render(<ApplicationsPage />);
    expect(screen.getAllByTestId(TEST_IDS.applications.row)).toHaveLength(2);
    expect(boardCards()).toHaveLength(0);

    fireEvent.click(screen.getByRole('radio', { name: 'applications.view.board' }));
    expect(screen.queryAllByTestId(TEST_IDS.applications.row)).toHaveLength(0);
    expect(boardCards()).toHaveLength(2);
    expect(useSessionStore.getState().applications.view).toBe('board');

    fireEvent.click(screen.getByRole('radio', { name: 'applications.view.list' }));
    expect(screen.getAllByTestId(TEST_IDS.applications.row)).toHaveLength(2);
    expect(boardCards()).toHaveLength(0);
  });

  it('restores the remembered view and falls back to list for an unknown value', () => {
    useSessionStore.setState((s) => ({ applications: { ...s.applications, view: 'board' } }));
    const { unmount } = render(<ApplicationsPage />);
    expect(boardCards()).toHaveLength(2);
    unmount();

    useSessionStore.setState((s) => ({ applications: { ...s.applications, view: 'bogus' } }));
    render(<ApplicationsPage />);
    expect(screen.getAllByTestId(TEST_IDS.applications.row)).toHaveLength(2);
  });

  it('applies the text filter and the stage-group filter in board view', () => {
    useSessionStore.setState((s) => ({
      applications: { ...s.applications, view: 'board', filter: 'alpha' },
    }));
    const { unmount } = render(<ApplicationsPage />);
    expect(boardCards()).toHaveLength(1);
    expect(document.querySelector('[data-board-card="a1"]')).not.toBeNull();
    unmount();

    useSessionStore.setState((s) => ({
      applications: { ...s.applications, filter: '', stageGroup: 'saved' },
    }));
    render(<ApplicationsPage />);
    expect(boardCards()).toHaveLength(1);
    expect(document.querySelector('[data-board-card="a2"]')).not.toBeNull();
  });

  it('sorts the merged Closed column by the active sort, not grouped by status', () => {
    useSessionStore.setState((s) => ({
      applications: { ...s.applications, view: 'board', sort: 'updated' },
    }));
    mockUseApplications.mockReturnValue({
      data: [
        makeApp({ id: 'r300', status: 'rejected', updatedAt: 300 }),
        makeApp({ id: 'g200', status: 'ghosted', updatedAt: 200 }),
        makeApp({ id: 'r100', status: 'rejected', updatedAt: 100 }),
      ],
      isLoading: false,
      isError: false,
    });
    render(<ApplicationsPage />);
    fireEvent.click(screen.getByRole('button', { name: 'applications.board.toggleClosed' }));
    const order = Array.from(
      document.querySelectorAll<HTMLElement>('[data-board-column="closed"] [data-board-card]')
    ).map((el) => el.dataset.boardCard);
    expect(order).toEqual(['r300', 'g200', 'r100']);
  });
});
