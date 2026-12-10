import { describe, expect, it, vi } from 'vitest';
import { waitFor } from '@testing-library/react';

import type * as Generate from '@/lib/generate';
import { renderHookWithClient } from '@/test-support';

import { useDocumentPreviewSvgs } from './use-document-preview';

const mockRender = vi.fn();
vi.mock('@/lib/generate', async (importOriginal) => {
  const actual = await importOriginal<typeof Generate>();
  return { ...actual, renderDocumentPreview: (...args: unknown[]) => mockRender(...args) };
});

const P = {
  text: 'Body',
  docType: 'resume' as const,
  templateId: 'classic' as const,
  atsMode: false,
};

describe('use-document-preview services', () => {
  it('renders the document through the export path with the request args', async () => {
    mockRender.mockResolvedValue(['<svg/>']);
    const { result } = renderHookWithClient(() =>
      useDocumentPreviewSvgs({ ...P, locale: 'de', accent: 'AABBCC' })
    );
    await waitFor(() => expect(result.current.data).toEqual(['<svg/>']));
    expect(mockRender).toHaveBeenCalledWith(
      'Body',
      'resume',
      undefined,
      'classic',
      false,
      'de',
      'AABBCC',
      undefined
    );
  });

  it('stays idle without a request or with blank text', () => {
    mockRender.mockClear();
    const { result: a } = renderHookWithClient(() => useDocumentPreviewSvgs(null));
    const { result: b } = renderHookWithClient(() => useDocumentPreviewSvgs({ ...P, text: '  ' }));
    expect(a.current.fetchStatus).toBe('idle');
    expect(b.current.fetchStatus).toBe('idle');
    expect(mockRender).not.toHaveBeenCalled();
  });
});
