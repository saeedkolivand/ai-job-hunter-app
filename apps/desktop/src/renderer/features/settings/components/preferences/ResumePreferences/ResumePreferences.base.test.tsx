import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { ResumePreferences } from './index';

const notifyError = vi.hoisted(() => vi.fn());

vi.mock('@ajh/translations', () => ({
  useTranslation: () => ({ t: (k: string) => k }),
}));

vi.mock('@ajh/ui', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useNotification: () => ({ success: vi.fn(), error: notifyError }),
}));

const mockBase = vi.fn().mockResolvedValue(undefined);
const mockTitle = vi.fn().mockResolvedValue(undefined);

vi.mock('@/services', () => ({
  useDocuments: () => ({
    data: [
      { _id: 'd1', title: 'Backend CV', source: 'pdf', createdAt: 1, isBase: true },
      { _id: 'd2', title: 'Design CV', source: 'pdf', createdAt: 2, isBase: false },
    ],
    isLoading: false,
  }),
  useRemoveDocument: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useSetDefaultDocument: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useSetDocumentBase: () => ({ mutateAsync: mockBase, isPending: false }),
  useSetDocumentTitle: () => ({ mutateAsync: mockTitle, isPending: false }),
}));
vi.mock('@/hooks/use-import-with-ocr', () => ({
  useImportWithOcr: () => ({ importFile: vi.fn(), isPending: false, isOcr: false }),
}));
vi.mock('@/components/resume/ProfileUrlImport', () => ({ ProfileUrlImport: () => null }));
vi.mock('@/components/contact/ContactConflictModal', () => ({ ContactConflictModal: () => null }));

beforeEach(() => {
  mockBase.mockReset().mockResolvedValue(undefined);
  mockTitle.mockReset().mockResolvedValue(undefined);
  notifyError.mockClear();
});

const startRename = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(
    screen.getAllByRole('button', { name: 'settings.resume.rename' })[1] as HTMLElement
  );
  return screen.getByRole('textbox', { name: 'settings.resume.rename' });
};

describe('ResumePreferences — base résumés', () => {
  it('shows the Base marker only on base documents', () => {
    render(<ResumePreferences />);
    expect(screen.getAllByText('settings.resume.baseBadge')).toHaveLength(1);
  });

  it('toggles base with the document id and next value', async () => {
    const user = userEvent.setup();
    render(<ResumePreferences />);
    const [first, second] = screen.getAllByRole('switch');
    await user.click(second as HTMLElement);
    expect(mockBase).toHaveBeenCalledWith({ id: 'd2', isBase: true });
    await user.click(first as HTMLElement);
    expect(mockBase).toHaveBeenCalledWith({ id: 'd1', isBase: false });
  });

  it('saves a trimmed title on Enter', async () => {
    const user = userEvent.setup();
    render(<ResumePreferences />);
    const input = await startRename(user);
    await user.clear(input);
    await user.type(input, '  Data Engineer  {Enter}');
    await waitFor(() =>
      expect(mockTitle).toHaveBeenCalledWith({ id: 'd2', title: 'Data Engineer' })
    );
  });

  it('cancels on Escape without saving', async () => {
    const user = userEvent.setup();
    render(<ResumePreferences />);
    const input = await startRename(user);
    await user.type(input, 'xyz{Escape}');
    expect(mockTitle).not.toHaveBeenCalled();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('shows an error and does not save an empty title', async () => {
    const user = userEvent.setup();
    render(<ResumePreferences />);
    const input = await startRename(user);
    await user.clear(input);
    await user.keyboard('{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('settings.resume.titleRequired');
    expect(mockTitle).not.toHaveBeenCalled();
  });

  it('shows the translated error toast when the base toggle fails', async () => {
    mockBase.mockRejectedValueOnce(new Error('boom'));
    const user = userEvent.setup();
    render(<ResumePreferences />);
    await user.click(screen.getAllByRole('switch')[1] as HTMLElement);
    await waitFor(() =>
      expect(notifyError).toHaveBeenCalledWith({ message: 'settings.resume.baseFailed' })
    );
  });

  it('keeps the editor and draft after a failed rename, and a retry succeeds', async () => {
    mockTitle.mockRejectedValueOnce(new Error('boom'));
    const user = userEvent.setup();
    render(<ResumePreferences />);
    const input = await startRename(user);
    await user.clear(input);
    await user.type(input, 'Data Engineer{Enter}');
    await waitFor(() =>
      expect(notifyError).toHaveBeenCalledWith({ message: 'settings.resume.renameFailed' })
    );
    const again = screen.getByRole('textbox', { name: 'settings.resume.rename' });
    expect(again).toHaveValue('Data Engineer');
    await user.type(again, '{Enter}');
    await waitFor(() => expect(mockTitle).toHaveBeenCalledTimes(2));
    expect(mockTitle).toHaveBeenLastCalledWith({ id: 'd2', title: 'Data Engineer' });
    await waitFor(() => expect(screen.queryByRole('textbox')).not.toBeInTheDocument());
  });

  it('locks the input while saving and never saves a newer draft', async () => {
    let resolve!: () => void;
    mockTitle.mockReturnValueOnce(new Promise<void>((r) => (resolve = r)));
    const user = userEvent.setup();
    render(<ResumePreferences />);
    const input = await startRename(user);
    await user.clear(input);
    await user.type(input, 'First{Enter}');
    await waitFor(() => expect(input).toHaveAttribute('readonly'));
    await user.type(input, 'Second{Enter}');
    expect(input).toHaveValue('First');
    expect(mockTitle).toHaveBeenCalledTimes(1);
    resolve();
    await waitFor(() => expect(screen.queryByRole('textbox')).not.toBeInTheDocument());
    expect(mockTitle).toHaveBeenCalledTimes(1);
  });

  it('returns focus to the rename button after Escape and after an Enter save', async () => {
    const user = userEvent.setup();
    render(<ResumePreferences />);
    let input = await startRename(user);
    await user.type(input, 'x{Escape}');
    expect(screen.getAllByRole('button', { name: 'settings.resume.rename' })[1]).toHaveFocus();

    input = await startRename(user);
    await user.clear(input);
    await user.type(input, 'Saved{Enter}');
    await waitFor(() =>
      expect(screen.getAllByRole('button', { name: 'settings.resume.rename' })[1]).toHaveFocus()
    );
  });

  it('does not steal focus on blur', async () => {
    const user = userEvent.setup();
    render(<ResumePreferences />);
    const input = await startRename(user);
    await user.clear(input);
    await user.type(input, 'Blurred');
    await user.tab();
    await waitFor(() => expect(screen.queryByRole('textbox')).not.toBeInTheDocument());
    expect(screen.getAllByRole('button', { name: 'settings.resume.rename' })[1]).not.toHaveFocus();
  });

  const renameButton = () =>
    screen.getAllByRole('button', { name: 'settings.resume.rename' })[1] as HTMLElement;

  it('refocuses the rename button once a pending Enter save resolves', async () => {
    let resolve!: () => void;
    mockTitle.mockReturnValueOnce(new Promise<void>((r) => (resolve = r)));
    const user = userEvent.setup();
    render(<ResumePreferences />);
    const input = await startRename(user);
    await user.clear(input);
    await user.type(input, 'Deferred{Enter}');
    await waitFor(() => expect(input).toHaveAttribute('readonly'));
    resolve();
    await waitFor(() => expect(renameButton()).toHaveFocus());
  });

  it('does not yank focus back when the user tabbed away during the save', async () => {
    let resolve!: () => void;
    mockTitle.mockReturnValueOnce(new Promise<void>((r) => (resolve = r)));
    const user = userEvent.setup();
    render(<ResumePreferences />);
    const input = await startRename(user);
    await user.clear(input);
    await user.type(input, 'Deferred{Enter}');
    await waitFor(() => expect(input).toHaveAttribute('readonly'));
    await user.tab();
    expect(input).not.toHaveFocus();
    resolve();
    await waitFor(() => expect(screen.queryByRole('textbox')).not.toBeInTheDocument());
    expect(renameButton()).not.toHaveFocus();
  });

  it('ignores an Enter that confirms an IME candidate, then saves on a real Enter', async () => {
    const user = userEvent.setup();
    render(<ResumePreferences />);
    const input = await startRename(user);
    await user.clear(input);
    await user.type(input, 'Ingénieur');
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
    fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 });
    expect(mockTitle).not.toHaveBeenCalled();
    expect(screen.getByRole('textbox')).toBeInTheDocument();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(mockTitle).toHaveBeenCalledWith({ id: 'd2', title: 'Ingénieur' }));
  });
});
