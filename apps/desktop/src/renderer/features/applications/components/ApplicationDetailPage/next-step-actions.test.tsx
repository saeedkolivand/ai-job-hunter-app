/**
 * ApplicationDetailPage — Next step: the Overview card, the header's ONE primary button,
 * and the "Mark applied" menu entry that replaced the Documents helper row.
 *
 * Shared mocks + fixtures live in ./test-support.
 */

import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

import { ApplicationDetailPage, renderLoaded } from './test-render';
import {
  makeApp,
  makeGen,
  mockNavigate,
  mockSeedFollowUp,
  mockSetStatusMutate,
  setLoaded,
  state,
} from './test-support';

const DAY = 86_400_000;
const action = (kind: string) => `applications.detail.nextStep.${kind}.action`;

/** Click the FIRST button of this kind (document order: the persistent header, then the card). */
function clickHeaderAction(kind: string) {
  const [first] = screen.getAllByRole('button', { name: action(kind) });
  if (!first) throw new Error('no action button');
  fireEvent.click(first);
}

/** The tab the last navigation moved to, via its functional search updater. */
const navigatedTab = () => {
  const call = mockNavigate.mock.calls.at(-1)?.[0] as {
    search: (prev: Record<string, unknown>) => { tab?: string };
  };
  return call.search({}).tab;
};

describe('ApplicationDetailPage — Next step', () => {
  it('saved without a generation: tailor, and the action opens the Documents tab', () => {
    renderLoaded({ status: 'saved' });

    // One primary per view: on Overview the card carries it, the header does not.
    expect(screen.getAllByRole('button', { name: action('tailor') })).toHaveLength(1);
    clickHeaderAction('tailor');

    expect(navigatedTab()).toBe('documents');
  });

  it('saved WITH a generation: mark applied, through the existing status mutation', () => {
    setLoaded(
      makeApp({ id: 'app-1', status: 'saved' }),
      [],
      [makeGen({ id: 'g1', jobUrl: 'u', applicationId: 'app-1' })]
    );
    render(<ApplicationDetailPage />);
    clickHeaderAction('markApplied');

    expect(mockSetStatusMutate).toHaveBeenCalledWith(
      { id: 'app-1', status: 'applied' },
      expect.anything()
    );
  });

  it('applied with an overdue follow-up: seeds the follow-up purpose and opens Reach out', () => {
    renderLoaded({
      status: 'applied',
      jobUrl: 'https://acme.com/job/1',
      nextActionAt: Date.now() - 3 * DAY,
    });

    expect(screen.getByText('applications.detail.nextStep.followUp.reasonOverdue')).toBeVisible();
    clickHeaderAction('followUp');

    expect(mockSeedFollowUp).toHaveBeenCalledWith('https://acme.com/job/1');
    expect(navigatedTab()).toBe('reach');
  });

  it('follow-up on an application with no job URL just opens Reach out (outreach needs a URL)', () => {
    renderLoaded({ status: 'applied', jobUrl: '', nextActionAt: Date.now() - DAY });
    clickHeaderAction('followUp');

    expect(mockSeedFollowUp).not.toHaveBeenCalled();
    expect(navigatedTab()).toBe('reach');
  });

  it('applied with no follow-up date: reveals the editor and focuses the date field', () => {
    renderLoaded({ status: 'applied', nextActionAt: undefined });
    expect(screen.queryByLabelText('applications.detail.nextActionLabel')).not.toBeInTheDocument();

    clickHeaderAction('setFollowUp');

    expect(screen.getByLabelText('applications.detail.nextActionLabel')).toHaveFocus();
  });

  it.each(['screening', 'interviewing'] as const)('%s: the action opens Prepare', (status) => {
    renderLoaded({ status });
    clickHeaderAction('prepare');

    expect(navigatedTab()).toBe('prepare');
  });

  it('closed or waiting applications show a summary and NO primary action', () => {
    renderLoaded({ status: 'rejected' });
    expect(screen.getByText('applications.detail.nextStep.none.closed')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /nextStep\..*\.action/ })).not.toBeInTheDocument();
  });

  it('an applied application with a future follow-up waits quietly', () => {
    renderLoaded({ status: 'applied', nextActionAt: Date.now() + 5 * DAY });
    expect(screen.getByText('applications.detail.nextStep.none.waiting')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /nextStep\..*\.action/ })).not.toBeInTheDocument();
  });

  it('ghosted gets its own reopen-able summary, with no action', () => {
    renderLoaded({ status: 'ghosted' });
    expect(screen.getByText('applications.detail.nextStep.none.ghosted')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /nextStep..*.action/ })).not.toBeInTheDocument();
  });

  it('keeps the primary button in the header on other tabs too', () => {
    state.tab = 'documents';
    renderLoaded({ status: 'saved' });

    expect(screen.getAllByRole('button', { name: action('tailor') })).toHaveLength(1);
  });
});

describe('ApplicationDetailPage — actions menu', () => {
  const openMenu = () =>
    fireEvent.click(screen.getByRole('button', { name: 'applications.row.actions' }));

  it('offers "Mark as applied" for a saved application and sets applied', () => {
    renderLoaded({ id: 'app-1', status: 'saved' });
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'applications.detail.markApplied' }));

    expect(mockSetStatusMutate).toHaveBeenCalledWith(
      { id: 'app-1', status: 'applied' },
      expect.anything()
    );
  });

  it('does not offer it once the application is past saved', () => {
    renderLoaded({ status: 'applied' });
    openMenu();

    expect(
      screen.queryByRole('menuitem', { name: 'applications.detail.markApplied' })
    ).not.toBeInTheDocument();
  });
});
