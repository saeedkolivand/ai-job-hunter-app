import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { ResumePreferences } from './index';

vi.mock('@ajh/translations', () => ({
  useTranslation: () => ({ t: (k: string) => k }),
}));

vi.mock('@ajh/ui', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useNotification: () => ({ success: vi.fn(), error: vi.fn() }),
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
  mockBase.mockClear();
  mockTitle.mockClear();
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
});
