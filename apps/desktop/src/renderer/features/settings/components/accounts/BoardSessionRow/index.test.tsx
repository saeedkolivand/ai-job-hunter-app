/**
 * BoardSessionRow — connect failure toasts and the backend-driven Done button.
 * Service hooks are module-mocked so the row renders in isolation.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

type Status = { connected?: boolean; signingIn?: boolean } | undefined;

const linkedInStatus = { data: { connected: false } as Status };
const boardStatus = { data: { connected: false } as Status };
const linkedInConnect = { isPending: false, mutateAsync: vi.fn() };
const boardConnect = { isPending: false, mutateAsync: vi.fn() };
const noDisconnect = { isPending: false, mutateAsync: vi.fn() };
const linkedInFinish = { mutate: vi.fn(), isError: false };
const boardFinish = { mutate: vi.fn(), isError: false };
const notify = { error: vi.fn(), success: vi.fn(), warning: vi.fn() };

vi.mock('@/services', () => ({
  useLinkedInStatus: () => linkedInStatus,
  useLinkedInConnect: () => linkedInConnect,
  useLinkedInDisconnect: () => noDisconnect,
  useLinkedInFinishLogin: () => linkedInFinish,
  useBoardStatus: () => boardStatus,
  useBoardConnect: () => boardConnect,
  useBoardDisconnect: () => noDisconnect,
  useBoardFinishLogin: () => boardFinish,
}));

vi.mock('@ajh/translations', () => ({
  useTranslation: () => ({
    t: (k: string, o?: { defaultValue?: string }) =>
      o?.defaultValue ? `${k}|${o.defaultValue}` : k,
  }),
}));

vi.mock('@ajh/ui', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useNotification: () => notify,
}));

import { BoardSessionRow } from './index';

const board = (id: string) => ({ id, name: id.toUpperCase(), hint: 'hint', useSessionAuth: true });

beforeEach(() => {
  linkedInStatus.data = { connected: false };
  boardStatus.data = { connected: false };
  for (const m of [linkedInConnect, boardConnect]) m.mutateAsync = vi.fn();
  linkedInFinish.mutate = vi.fn();
  boardFinish.mutate = vi.fn();
  Object.values(notify).forEach((f) => f.mockClear());
});

describe('BoardSessionRow connect failures', () => {
  it('maps a coded failure to its localized message', async () => {
    boardConnect.mutateAsync.mockResolvedValue({ connected: false, errorCode: 'alreadyOpen' });
    render(<BoardSessionRow board={board('indeed')} />);
    await userEvent.click(screen.getByRole('button', { name: /boards\.connect$/ }));
    await waitFor(() => expect(notify.error).toHaveBeenCalledTimes(1));
    const message = notify.error.mock.calls[0]?.[0].message as string;
    expect(message.startsWith('settings.accounts.boards.loginErrors.alreadyOpen')).toBe(true);
    // An unknown code still falls back to the generic message.
    expect(message).toContain('settings.accounts.boards.connectFailed');
  });

  it('falls back to the generic message when the connect call throws', async () => {
    boardConnect.mutateAsync.mockRejectedValue('boom');
    render(<BoardSessionRow board={board('indeed')} />);
    await userEvent.click(screen.getByRole('button', { name: /boards\.connect$/ }));
    await waitFor(() =>
      expect(notify.error).toHaveBeenCalledWith({
        message: 'settings.accounts.boards.connectFailed',
      })
    );
  });

  it('warns, not errors, when the sign-in just was not completed', async () => {
    boardConnect.mutateAsync.mockResolvedValue({ connected: false });
    render(<BoardSessionRow board={board('indeed')} />);
    await userEvent.click(screen.getByRole('button', { name: /boards\.connect$/ }));
    await waitFor(() => expect(notify.warning).toHaveBeenCalledTimes(1));
    expect(notify.error).not.toHaveBeenCalled();
  });
});

describe('BoardSessionRow Done button (backend signingIn)', () => {
  it('shows Done for a generic board and finishes THAT board', async () => {
    boardStatus.data = { connected: false, signingIn: true };
    render(<BoardSessionRow board={board('indeed')} />);
    await userEvent.click(
      screen.getByRole('button', { name: 'settings.accounts.boards.signInDone' })
    );
    expect(boardFinish.mutate).toHaveBeenCalledWith('indeed');
    expect(linkedInFinish.mutate).not.toHaveBeenCalled();
  });

  it('routes LinkedIn to its own finish hook', async () => {
    linkedInStatus.data = { connected: false, signingIn: true };
    render(<BoardSessionRow board={board('linkedin')} />);
    await userEvent.click(
      screen.getByRole('button', { name: 'settings.accounts.boards.signInDone' })
    );
    expect(linkedInFinish.mutate).toHaveBeenCalledTimes(1);
    expect(boardFinish.mutate).not.toHaveBeenCalled();
  });

  it('offers Connect, not Done, when no window is open', () => {
    render(<BoardSessionRow board={board('indeed')} />);
    expect(screen.queryByText('settings.accounts.boards.signInDone')).toBeNull();
  });
});
