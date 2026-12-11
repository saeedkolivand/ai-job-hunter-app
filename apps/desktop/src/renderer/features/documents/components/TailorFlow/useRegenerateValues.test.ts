import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

import { buildTailorDefaults } from './lib/tailor-state';
import { useRegenerateValues } from './useRegenerateValues';

vi.mock('@/services', () => ({
  useDocuments: () => ({ data: [{ _id: 'stored' }, { _id: 'ran' }, { _id: 'now' }] }),
}));

const form = (id?: string) => buildTailorDefaults('text', false, id);

describe('useRegenerateValues', () => {
  it("on a cold mount, regenerates from the stored generation's base résumé", () => {
    const { result } = renderHook(() => useRegenerateValues('stored'));
    expect(result.current.forRegenerate(form('now')).resumeDocId).toBe('stored');
  });

  it('a run started in this mount outranks a stale stored generation', () => {
    const { result } = renderHook(() => useRegenerateValues('stored'));
    result.current.noteRun(form('ran'));
    expect(result.current.forRegenerate(form('now')).resumeDocId).toBe('ran');
  });

  it('a pasted-text run in this mount keeps the form as is', () => {
    const { result } = renderHook(() => useRegenerateValues('stored'));
    result.current.noteRun(form(undefined));
    const values = form(undefined);
    expect(result.current.forRegenerate(values)).toBe(values);
  });

  it('builds the request apart from the form: the editor snapshot is never rewritten', () => {
    const { result } = renderHook(() => useRegenerateValues('stored'));
    const formB = { ...form('now'), resume: 'text of B' };
    result.current.noteRun({ ...form('ran'), resume: 'text of A' });
    const request = result.current.forRegenerate(formB);
    expect(request.resumeDocId).toBe('ran');
    expect(request).not.toBe(formB);
    expect(formB).toMatchObject({ resumeDocId: 'now', resume: 'text of B' });
  });
});
