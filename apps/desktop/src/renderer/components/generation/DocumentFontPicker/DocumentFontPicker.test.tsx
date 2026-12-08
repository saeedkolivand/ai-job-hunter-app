import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { DOCUMENT_BODY_PT_MAX } from '@/store/preferences-schema';
import { usePreferencesStore } from '@/store/preferences-store';

import { DocumentFontPicker } from './index';

vi.mock('@ajh/translations', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

beforeEach(() => {
  localStorage.clear();
  usePreferencesStore.getState().resetPreferences();
});

const checked = (name: string) => screen.getByRole('radio', { name }).getAttribute('aria-checked');

describe('DocumentFontPicker', () => {
  it('starts on Template default / Default size', () => {
    render(<DocumentFontPicker />);
    expect(checked('aiGenerate.documentSize_default')).toBe('true');
    expect(usePreferencesStore.getState().documentBodyPt).toBeUndefined();
  });

  it('prefills from the remembered preferences', () => {
    usePreferencesStore.getState().setDocumentBodyPt(11.5);
    usePreferencesStore.getState().setDocumentFontFamily('inter');
    render(<DocumentFontPicker />);
    expect(checked('aiGenerate.documentSize_large')).toBe('true');
    expect(screen.getByText('Inter')).toBeInTheDocument();
  });

  it('presets write 9.5 / undefined / 11.5 to the store', async () => {
    const user = userEvent.setup();
    render(<DocumentFontPicker />);
    await user.click(screen.getByRole('radio', { name: 'aiGenerate.documentSize_small' }));
    expect(usePreferencesStore.getState().documentBodyPt).toBe(9.5);
    await user.click(screen.getByRole('radio', { name: 'aiGenerate.documentSize_large' }));
    expect(usePreferencesStore.getState().documentBodyPt).toBe(11.5);
    await user.click(screen.getByRole('radio', { name: 'aiGenerate.documentSize_default' }));
    expect(usePreferencesStore.getState().documentBodyPt).toBeUndefined();
  });

  it('a typed number selects no preset', async () => {
    const user = userEvent.setup();
    render(<DocumentFontPicker />);
    const input = screen.getByRole('spinbutton', { name: 'aiGenerate.documentSize' });
    await user.clear(input);
    await user.type(input, '10.5');
    expect(usePreferencesStore.getState().documentBodyPt).toBe(10.5);
    for (const k of ['small', 'default', 'large'])
      expect(checked(`aiGenerate.documentSize_${k}`)).toBe('false');
  });

  it('an unedited focus + blur leaves the unset size untouched', async () => {
    const user = userEvent.setup();
    render(<DocumentFontPicker />);
    const input = screen.getByRole('spinbutton', { name: 'aiGenerate.documentSize' });
    await user.click(input);
    await user.tab();
    expect(usePreferencesStore.getState().documentBodyPt).toBeUndefined();
    expect(checked('aiGenerate.documentSize_default')).toBe('true');
  });

  it('a typed out-of-range value commits its clamped value on blur', async () => {
    const user = userEvent.setup();
    render(<DocumentFontPicker />);
    const input = screen.getByRole('spinbutton', { name: 'aiGenerate.documentSize' });
    await user.clear(input);
    await user.type(input, '99');
    await user.tab();
    expect(usePreferencesStore.getState().documentBodyPt).toBe(DOCUMENT_BODY_PT_MAX);
  });
});
