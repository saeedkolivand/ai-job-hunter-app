import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { usePreferencesStore } from '@/store/preferences-store';

import { ResumeLengthPicker } from './index';

vi.mock('@ajh/translations', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

beforeEach(() => {
  localStorage.clear();
  usePreferencesStore.getState().resetPreferences();
});

describe('ResumeLengthPicker', () => {
  it('starts on the market default (undefined)', () => {
    render(<ResumeLengthPicker />);
    expect(usePreferencesStore.getState().pageTarget).toBeUndefined();
    expect(screen.getByRole('radio', { name: 'aiGenerate.resumeLengthDefault' })).toBeChecked();
  });

  it('persists 1 page, 2 pages, then back to the market default', async () => {
    const user = userEvent.setup();
    render(<ResumeLengthPicker />);
    await user.click(screen.getByRole('radio', { name: 'aiGenerate.resumeLength_1' }));
    expect(usePreferencesStore.getState().pageTarget).toBe(1);
    await user.click(screen.getByRole('radio', { name: 'aiGenerate.resumeLength_2' }));
    expect(usePreferencesStore.getState().pageTarget).toBe(2);
    await user.click(screen.getByRole('radio', { name: 'aiGenerate.resumeLengthDefault' }));
    expect(usePreferencesStore.getState().pageTarget).toBeUndefined();
  });

  it('prefills from the remembered preference', () => {
    usePreferencesStore.getState().setPageTarget(2);
    render(<ResumeLengthPicker />);
    expect(screen.getByRole('radio', { name: 'aiGenerate.resumeLength_2' })).toBeChecked();
  });
});
