import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

const linkedInFinish = { mutate: vi.fn(), isError: false };
const boardFinish = { mutate: vi.fn(), isError: false };

vi.mock('@/services', () => ({
  useLinkedInFinishLogin: () => linkedInFinish,
  useBoardFinishLogin: () => boardFinish,
}));
vi.mock('@ajh/translations', () => ({ useTranslation: () => ({ t: (k: string) => k }) }));

import { BoardSignInDoneButton } from './index';

describe('BoardSignInDoneButton', () => {
  it('shows no error until finishing fails', () => {
    render(<BoardSignInDoneButton board="indeed" />);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows the localized error when finishing rejects', () => {
    boardFinish.isError = true;
    render(<BoardSignInDoneButton board="indeed" />);
    expect(screen.getByRole('alert').textContent).toBe('settings.accounts.boards.signInDoneFailed');
    boardFinish.isError = false;
  });

  it('reads the error of the hook that belongs to the board', () => {
    linkedInFinish.isError = true;
    render(<BoardSignInDoneButton board="indeed" />);
    expect(screen.queryByRole('alert')).toBeNull();
    linkedInFinish.isError = false;
  });
});
