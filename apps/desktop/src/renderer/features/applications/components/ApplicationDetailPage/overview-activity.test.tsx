/**
 * ApplicationDetailPage — Overview "Recent activity": the latest three events, and the
 * unconfirmed (email-derived) ones that must stay reviewable.
 *
 * Shared mocks + fixtures live in ./test-support.
 */

import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

import { ApplicationDetailPage } from './test-render';
import { makeApp, makeEvent, setLoaded, state } from './test-support';

const SEE = { name: 'applications.detail.overview.seeTimeline' };
const HIDE = { name: 'applications.detail.overview.hideTimeline' };
const ACCEPT = { name: 'applications.detail.timeline.acceptAria' };

// Distinct day + status per event, so selection AND order are both observable.
const STATUSES = ['saved', 'applied', 'screening', 'interviewing', 'offer'] as const;
const five = STATUSES.map((toStatus, i) =>
  makeEvent({ eventId: i + 1, at: new Date(2026, 0, i + 1, 12).getTime(), toStatus })
);

describe('ApplicationDetailPage — Overview recent activity', () => {
  it('lists only the latest three events, newest first', () => {
    state.tab = 'overview';
    setLoaded(makeApp(), five);
    render(<ApplicationDetailPage />);

    const items = screen.getAllByRole('listitem').map((li) => li.textContent ?? '');
    expect(items).toHaveLength(3);
    ['offer', 'interviewing', 'screening'].forEach((s, i) =>
      expect(items[i]).toContain(`applications.status.${s}`)
    );
  });

  it('"See full timeline" shows the whole list in place of the recent three, with no nested scroller', () => {
    state.tab = 'overview';
    setLoaded(makeApp(), five);
    render(<ApplicationDetailPage />);
    expect(screen.getByRole('button', SEE)).not.toHaveAttribute('aria-controls');

    fireEvent.click(screen.getByRole('button', SEE));

    const full = document.getElementById('appdetail-full-timeline');
    expect(full).toBeInTheDocument();
    expect(screen.getByRole('button', HIDE)).toHaveAttribute(
      'aria-controls',
      'appdetail-full-timeline'
    );
    expect(full?.querySelector('.overflow-y-auto')).toBeNull();
  });

  it('opens the timeline by itself for an unconfirmed email event, with its Accept control', () => {
    state.tab = 'overview';
    setLoaded(makeApp(), [makeEvent({ source: 'email', confirmed: false })]);
    render(<ApplicationDetailPage />);

    expect(screen.getByRole('button', ACCEPT)).toBeInTheDocument();
    expect(screen.getByRole('button', HIDE)).toHaveAttribute('aria-expanded', 'true');
  });

  it('keeps the auto-opened timeline open once the last unconfirmed event is accepted', () => {
    state.tab = 'overview';
    setLoaded(makeApp(), [makeEvent({ source: 'email', confirmed: false })]);
    const { rerender } = render(<ApplicationDetailPage />);

    setLoaded(makeApp(), [makeEvent({ source: 'email', confirmed: true })]);
    rerender(<ApplicationDetailPage />);

    expect(screen.getByRole('button', HIDE)).toHaveAttribute('aria-expanded', 'true');
    expect(document.getElementById('appdetail-full-timeline')).toBeInTheDocument();
  });

  it('lets the user collapse the auto-opened timeline, then marks the event in the recent list', () => {
    state.tab = 'overview';
    setLoaded(makeApp(), [makeEvent({ source: 'email', confirmed: false })]);
    render(<ApplicationDetailPage />);

    fireEvent.click(screen.getByRole('button', HIDE));

    expect(screen.queryByRole('button', ACCEPT)).not.toBeInTheDocument();
    expect(screen.getByText('applications.detail.timeline.provisionalBadge')).toBeInTheDocument();
  });

  it('keeps the timeline closed when every event is confirmed', () => {
    state.tab = 'overview';
    setLoaded(makeApp(), [makeEvent({ source: 'email', confirmed: true })]);
    render(<ApplicationDetailPage />);

    expect(screen.getByRole('button', SEE)).toHaveAttribute('aria-expanded', 'false');
    expect(
      screen.queryByText('applications.detail.timeline.provisionalBadge')
    ).not.toBeInTheDocument();
  });
});
