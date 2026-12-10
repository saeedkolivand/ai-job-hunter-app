import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('@ajh/translations', () => ({
  useTranslation: () => ({
    i18n: { resolvedLanguage: 'en' },
    t: (k: string, p?: Record<string, unknown>) => (p ? `${k}:${Object.values(p).join(',')}` : k),
  }),
}));

const mockMutate = vi.fn();
let mockResult: unknown;
let mockReject = false;
let mockPrefs: { speaksLanguages?: string[] } | undefined;

vi.mock('@/services', () => ({
  useJobPreferences: () => ({ data: mockPrefs }),
  useSetJobPreferences: () => {
    const [isPending, setPending] = useState(false);
    return {
      isPending,
      mutateAsync: async (v: unknown) => {
        mockMutate(v);
        if (mockReject) throw new Error('boom');
        if (mockResult === 'hang') {
          setPending(true);
          return new Promise(() => {});
        }
        return mockResult;
      },
    };
  },
}));

import { SpokenLanguagesPreferences } from './index';

beforeEach(() => {
  mockMutate.mockClear();
  mockResult = undefined;
  mockReject = false;
  mockPrefs = { speaksLanguages: ['en'] };
});

describe('SpokenLanguagesPreferences', () => {
  it('saves the chosen language code appended to the current list', async () => {
    const user = userEvent.setup();
    render(<SpokenLanguagesPreferences />);
    await user.click(screen.getByRole('button', { name: /settings.speaksLanguages.addLabel/ }));
    await user.click(await screen.findByText('German'));
    expect(mockMutate).toHaveBeenCalledWith({ speaksLanguages: ['en', 'de'] });
  });

  it('removes a language, and removing the last one saves an empty list (filter off)', async () => {
    const user = userEvent.setup();
    render(<SpokenLanguagesPreferences />);
    await user.click(
      screen.getByRole('button', { name: 'settings.speaksLanguages.remove:English' })
    );
    expect(mockMutate).toHaveBeenCalledWith({ speaksLanguages: [] });
  });

  it('does not write before preferences have loaded', () => {
    mockPrefs = undefined;
    render(<SpokenLanguagesPreferences />);
    expect(
      screen
        .getByRole('button', { name: /settings.speaksLanguages.addLabel/ })
        .hasAttribute('disabled')
    ).toBe(true);
  });

  it.each([
    ['rejects', true, undefined],
    ['resolves { error }', false, { error: 'store failed' }],
  ])('shows a localized error when the save %s, and stays retryable', async (_n, reject, res) => {
    mockReject = reject;
    mockResult = res;
    const user = userEvent.setup();
    render(<SpokenLanguagesPreferences />);
    await user.click(
      screen.getByRole('button', { name: 'settings.speaksLanguages.remove:English' })
    );
    expect((await screen.findByRole('alert')).textContent).toBe(
      'settings.speaksLanguages.saveError'
    );
    mockReject = false;
    mockResult = undefined;
    await user.click(
      screen.getByRole('button', { name: 'settings.speaksLanguages.remove:English' })
    );
    expect(mockMutate).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('blocks a second edit while the first save is pending', async () => {
    mockResult = 'hang';
    const user = userEvent.setup();
    render(<SpokenLanguagesPreferences />);
    await user.click(screen.getByRole('button', { name: /settings.speaksLanguages.addLabel/ }));
    await user.click(await screen.findByText('German'));
    expect(mockMutate).toHaveBeenCalledTimes(1);
    const add = screen.getByRole('button', { name: /settings.speaksLanguages.addLabel/ });
    expect(add.hasAttribute('disabled')).toBe(true);
    expect(
      screen
        .getByRole('button', { name: 'settings.speaksLanguages.remove:English' })
        .hasAttribute('disabled')
    ).toBe(true);
  });
});
