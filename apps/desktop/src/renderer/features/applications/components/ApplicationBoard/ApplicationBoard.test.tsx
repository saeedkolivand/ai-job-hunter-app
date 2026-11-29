/**
 * ApplicationBoard — columns, drag/drop and keyboard moves.
 *
 * `@ajh/ui` (ActionMenu, ModalShell, Button) is used real, so the Closed picker
 * and the "Move to" menu are exercised through their actual roles. The status
 * mutation is a spy: the assertion is "the SAME mutation the row dropdown uses
 * was called with {id, status}", not any mock-side effect.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';

import { type Application, APPLICATION_STAGES } from '@ajh/shared';

import { makeApplication as makeApp } from '@/features/applications/lib/test-fixtures';

import { ApplicationBoard } from './index';

vi.mock('@ajh/translations', () => ({
  // Interpolation values are appended so parameterised labels stay distinguishable.
  useTranslation: () => ({
    t: (key: string, opts?: Record<string, unknown>) =>
      opts ? `${key}:${Object.values(opts).join('|')}` : key,
  }),
}));

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }));

const mockMutate = vi.fn<(vars: { id: string; status: string }) => Promise<unknown>>();

vi.mock('@/services/use-applications', () => ({
  useSetApplicationStatus: () => ({ mutateAsync: mockMutate, isPending: false }),
}));

const APPS: Application[] = [
  makeApp({ id: 's1', status: 'saved', title: 'Saved Role' }),
  makeApp({ id: 'a1', status: 'applied', title: 'Applied Role' }),
  makeApp({ id: 'i1', status: 'interviewing', title: 'Interview Role' }),
  makeApp({ id: 'r1', status: 'rejected', title: 'Rejected Role' }),
  makeApp({ id: 'g1', status: 'ghosted', title: 'Ghosted Role' }),
];

const column = (id: string) =>
  document.querySelector<HTMLElement>(`[data-board-column="${id}"]`) as HTMLElement;
const card = (id: string) =>
  document.querySelector<HTMLElement>(`[data-board-card="${id}"]`) as HTMLElement;
const dt = { dataTransfer: { setData: vi.fn(), effectAllowed: '' } };

const drag = (cardId: string, columnId: string) => {
  fireEvent.dragStart(card(cardId), dt);
  fireEvent.dragOver(column(columnId), dt);
  fireEvent.drop(column(columnId), dt);
};

let view: ReturnType<typeof render>;

beforeEach(() => {
  mockMutate.mockReset().mockResolvedValue({});
  view = render(<ApplicationBoard applications={APPS} />);
});

describe('ApplicationBoard — columns', () => {
  it('renders the funnel columns from the registry in order, then a Closed column', () => {
    const funnel = APPLICATION_STAGES.slice(0, 6).map((s) => s.id);
    const ids = Array.from(document.querySelectorAll('[data-board-column]')).map((el) =>
      el.getAttribute('data-board-column')
    );
    expect(ids).toEqual([...funnel, 'closed']);
  });

  it('puts each card in its column and labels the region with a count', () => {
    expect(column('applied').contains(card('a1'))).toBe(true);
    expect(column('saved').contains(card('s1'))).toBe(true);
    expect(column('applied')).toHaveAttribute(
      'aria-label',
      'applications.board.columnAria:applications.stages.applied|1'
    );
  });

  it('collapses Closed by default, counts its cards, and shows each one’s own status when expanded', () => {
    expect(card('r1')).toBeNull();
    expect(column('closed')).toHaveAttribute(
      'aria-label',
      'applications.board.columnAria:applications.board.closed|2'
    );

    fireEvent.click(
      within(column('closed')).getByRole('button', { name: 'applications.board.toggleClosed' })
    );
    expect(within(card('r1')).getByText('applications.status.rejected')).toBeInTheDocument();
    expect(within(card('g1')).getByText('applications.status.ghosted')).toBeInTheDocument();
  });
});

describe('ApplicationBoard — drag and drop', () => {
  it('drop on a funnel column calls the status mutation with that status', () => {
    drag('a1', 'offer');
    expect(mockMutate).toHaveBeenCalledTimes(1);
    expect(mockMutate.mock.calls[0]?.[0]).toEqual({ id: 'a1', status: 'offer' });
  });

  it('drop on the card’s own column does nothing', () => {
    drag('a1', 'applied');
    expect(mockMutate).not.toHaveBeenCalled();
  });

  it('drop on Closed opens the picker; picking ghosted mutates to ghosted', () => {
    drag('a1', 'closed');
    expect(mockMutate).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'applications.status.ghosted' }));
    expect(mockMutate.mock.calls[0]?.[0]).toEqual({ id: 'a1', status: 'ghosted' });
  });

  it('cancelling the Closed picker does not mutate', () => {
    drag('a1', 'closed');
    fireEvent.click(screen.getByRole('button', { name: 'applications.board.pickerCancel' }));
    expect(mockMutate).not.toHaveBeenCalled();
    expect(screen.queryByText('applications.board.pickerTitle')).not.toBeInTheDocument();
  });

  it('dropping a closed card on Closed does not reopen the picker', () => {
    fireEvent.click(
      within(column('closed')).getByRole('button', { name: 'applications.board.toggleClosed' })
    );
    drag('r1', 'closed');
    expect(screen.queryByText('applications.board.pickerTitle')).not.toBeInTheDocument();
  });

  it('shows the stage error when the mutation fails', async () => {
    mockMutate.mockRejectedValue(new Error('nope'));
    drag('a1', 'offer');
    expect(await screen.findByRole('alert')).toHaveTextContent('applications.row.statusError');
  });

  it('shows the error of an EARLIER concurrent move that fails while a later one succeeds', async () => {
    let failFirst: (e: Error) => void = () => {};
    mockMutate
      .mockImplementationOnce(
        () =>
          new Promise((_res, rej) => {
            failFirst = rej;
          })
      )
      .mockResolvedValueOnce({});
    drag('a1', 'offer');
    drag('s1', 'screening');
    expect(mockMutate).toHaveBeenCalledTimes(2);
    await act(async () => {
      failFirst(new Error('first failed'));
    });
    expect(screen.getByRole('alert')).toHaveTextContent('applications.row.statusError');
  });
});

describe('ApplicationBoard — keyboard "Move to"', () => {
  it('moves a card via its menu and calls the mutation', () => {
    fireEvent.click(
      screen.getByRole('button', { name: 'applications.board.moveToAria:Applied Role' })
    );
    // The current stage is not offered as a destination.
    expect(
      screen.queryByRole('menuitem', {
        name: 'applications.board.moveToStage:applications.status.applied',
      })
    ).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('menuitem', {
        name: 'applications.board.moveToStage:applications.status.screening',
      })
    );
    expect(mockMutate.mock.calls[0]?.[0]).toEqual({ id: 'a1', status: 'screening' });
  });

  it('hands focus to the card in its new column after the move lands', async () => {
    fireEvent.click(
      screen.getByRole('button', { name: 'applications.board.moveToAria:Applied Role' })
    );
    fireEvent.click(
      screen.getByRole('menuitem', {
        name: 'applications.board.moveToStage:applications.status.screening',
      })
    );
    await act(async () => {});
    // The refetch: same card, new status.
    const moved = APPS.map((a) => (a.id === 'a1' ? { ...a, status: 'screening' as const } : a));
    view.rerender(<ApplicationBoard applications={moved} />);
    expect(document.activeElement).toBe(
      document.querySelector(
        '[data-board-column="screening"] [data-board-card="a1"] [data-board-open]'
      )
    );
  });

  it('does not steal focus on a later refetch when the destination never rendered the card', async () => {
    fireEvent.click(
      screen.getByRole('button', { name: 'applications.board.moveToAria:Applied Role' })
    );
    fireEvent.click(
      screen.getByRole('menuitem', {
        name: 'applications.board.moveToStage:applications.status.screening',
      })
    );
    await act(async () => {});
    // Filter hid the destination: the card is simply gone from the board.
    const without = APPS.filter((a) => a.id !== 'a1');
    view.rerender(<ApplicationBoard applications={without} />);
    view.rerender(<ApplicationBoard applications={[...without]} />);
    // A later change finally lands the card in the destination.
    const moved = [...without, makeApp({ id: 'a1', status: 'screening', title: 'Applied Role' })];
    view.rerender(<ApplicationBoard applications={moved} />);
    expect(document.activeElement).toBe(document.body);
  });

  it('survives a hostile record id (quote / bracket) in the post-move focus lookup', async () => {
    view.unmount();
    const id = 'x"] [y';
    const hostile = [makeApp({ id, status: 'applied', title: 'Hostile Role' })];
    const v = render(<ApplicationBoard applications={hostile} />);
    fireEvent.click(
      screen.getByRole('button', { name: 'applications.board.moveToAria:Hostile Role' })
    );
    fireEvent.click(
      screen.getByRole('menuitem', {
        name: 'applications.board.moveToStage:applications.status.screening',
      })
    );
    await act(async () => {});
    const moved = hostile.map((a) => ({ ...a, status: 'screening' as const }));
    expect(() => v.rerender(<ApplicationBoard applications={moved} />)).not.toThrow();
    const open = Array.from(document.querySelectorAll<HTMLElement>('[data-board-card]'))
      .find((el) => el.dataset.boardCard === id)
      ?.querySelector('[data-board-open]');
    expect(document.activeElement).toBe(open);
  });
});

describe('ApplicationBoard — focus handoff waits for the refetch', () => {
  it('keeps the handoff through unrelated re-renders until the data reflects the move', async () => {
    fireEvent.click(
      screen.getByRole('button', { name: 'applications.board.moveToAria:Applied Role' })
    );
    fireEvent.click(
      screen.getByRole('menuitem', {
        name: 'applications.board.moveToStage:applications.status.screening',
      })
    );
    await act(async () => {});
    // Delayed refetch: unrelated re-renders with a fresh array of STALE data.
    view.rerender(<ApplicationBoard applications={[...APPS]} />);
    view.rerender(<ApplicationBoard applications={[...APPS]} />);
    expect(document.activeElement).toBe(document.body);
    // The refetch finally lands.
    const moved = APPS.map((a) => (a.id === 'a1' ? { ...a, status: 'screening' as const } : a));
    view.rerender(<ApplicationBoard applications={moved} />);
    expect(document.activeElement).toBe(
      document.querySelector(
        '[data-board-column="screening"] [data-board-card="a1"] [data-board-open]'
      )
    );
  });
});

describe('ApplicationBoard — deep-linked closed application', () => {
  it('opens the Closed column for a highlighted rejected application, only then', () => {
    expect(card('r1')).toBeNull();
    view.rerender(<ApplicationBoard applications={APPS} highlightId="r1" />);
    expect(card('r1')).not.toBeNull();
  });

  it('leaves Closed collapsed when the highlight is a funnel application', () => {
    view.rerender(<ApplicationBoard applications={APPS} highlightId="a1" />);
    expect(card('r1')).toBeNull();
  });
});

describe('ApplicationBoard — deep-link marker', () => {
  it('marks the highlighted card like the list row and scrolls it into view', () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    view.rerender(<ApplicationBoard applications={APPS} highlightId="a1" />);
    expect(card('a1')).toHaveClass('ring-2', 'ring-brand/60');
    expect(card('a1')).toHaveAttribute('data-highlighted', 'true');
    expect(card('s1')).not.toHaveClass('ring-2');
    expect(scroll).toHaveBeenCalledTimes(1);
  });
});

describe('ApplicationBoard — concurrent moves', () => {
  it('a failed move does not cancel another move’s pending focus handoff', async () => {
    let failA: (e: Error) => void = () => {};
    mockMutate
      .mockImplementationOnce(
        () =>
          new Promise((_res, rej) => {
            failA = rej;
          })
      )
      .mockResolvedValueOnce({});
    drag('s1', 'screening'); // A: pending, will fail
    drag('a1', 'offer'); // B: succeeds, refetch still pending
    await act(async () => {});
    await act(async () => {
      failA(new Error('A failed'));
    });
    expect(screen.getByRole('alert')).toBeInTheDocument();
    const moved = APPS.map((a) => (a.id === 'a1' ? { ...a, status: 'offer' as const } : a));
    view.rerender(<ApplicationBoard applications={moved} />);
    expect(document.activeElement).toBe(
      document.querySelector('[data-board-column="offer"] [data-board-card="a1"] [data-board-open]')
    );
  });
});
