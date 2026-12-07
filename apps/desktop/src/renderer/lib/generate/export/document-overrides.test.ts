import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { usePreferencesStore } from '@/store/preferences-store';

import { _registerClient } from '../../app-client';
import { createMockClient } from '../../mock-client';
import { BODY_PT_PRESETS, bodyPresetOf, getDocumentOverrides } from './document-overrides';
import { exportDOCX, exportPDF, renderDocumentPreview } from './export';

const TEXT = '# Jane Doe\n\n## Experience\n- Built things';

beforeEach(() => {
  localStorage.clear();
  usePreferencesStore.getState().resetPreferences();
});
afterEach(() => vi.restoreAllMocks());

describe('size presets', () => {
  it('maps Small/Default/Large to 9.5 / undefined / 11.5', () => {
    expect(BODY_PT_PRESETS).toEqual({ small: 9.5, default: undefined, large: 11.5 });
  });

  it('selects a preset from a stored value; a typed number selects none', () => {
    expect(bodyPresetOf(undefined)).toBe('default');
    expect(bodyPresetOf(9.5)).toBe('small');
    expect(bodyPresetOf(11.5)).toBe('large');
    expect(bodyPresetOf(10.5)).toBeUndefined();
  });
});

describe('getDocumentOverrides', () => {
  it('Template default sends neither field (keys absent)', () => {
    expect(getDocumentOverrides()).toEqual({});
    expect('fontFamily' in getDocumentOverrides()).toBe(false);
    expect('bodyPt' in getDocumentOverrides()).toBe(false);
  });

  it('clamps the size on the UI side (store setter and request)', () => {
    usePreferencesStore.getState().setDocumentBodyPt(30);
    expect(usePreferencesStore.getState().documentBodyPt).toBe(12);
    usePreferencesStore.getState().setDocumentBodyPt(2);
    expect(getDocumentOverrides().bodyPt).toBe(9);
    usePreferencesStore.getState().setDocumentBodyPt(undefined);
    expect(getDocumentOverrides()).toEqual({});
  });
});

describe('request threading', () => {
  it('export (PDF + DOCX) AND preview carry the same remembered values', async () => {
    usePreferencesStore.getState().setDocumentFontFamily('manrope');
    usePreferencesStore.getState().setDocumentBodyPt(11.5);
    const exportAndSave = vi.fn().mockResolvedValue('/out');
    const renderPreviewImages = vi.fn().mockResolvedValue({ pages: [] });
    _registerClient(createMockClient({ documents: { exportAndSave, renderPreviewImages } }));

    await exportPDF(TEXT, 'a.pdf');
    await exportDOCX(TEXT, 'a.docx');
    await renderDocumentPreview(TEXT);

    const want = expect.objectContaining({ fontFamily: 'manrope', bodyPt: 11.5 });
    expect(exportAndSave).toHaveBeenNthCalledWith(1, want);
    expect(exportAndSave).toHaveBeenNthCalledWith(2, want);
    expect(renderPreviewImages).toHaveBeenCalledWith(want);
  });

  it('Template default → none of the three requests carry the keys', async () => {
    const exportAndSave = vi.fn().mockResolvedValue('/out');
    const renderPreviewImages = vi.fn().mockResolvedValue({ pages: [] });
    _registerClient(createMockClient({ documents: { exportAndSave, renderPreviewImages } }));

    await exportPDF(TEXT, 'a.pdf');
    await renderDocumentPreview(TEXT);

    for (const call of [exportAndSave.mock.calls[0]?.[0], renderPreviewImages.mock.calls[0]?.[0]]) {
      expect(call).not.toHaveProperty('fontFamily');
      expect(call).not.toHaveProperty('bodyPt');
    }
  });
});
