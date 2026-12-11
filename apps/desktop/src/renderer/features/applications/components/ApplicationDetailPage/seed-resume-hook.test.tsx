import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

import type { Application } from '@ajh/shared';

import { useSeedResume } from './application-job';

vi.mock('@/components/assistants', () => ({ useJobDescription: vi.fn() }));
vi.mock('@/hooks/useDefaultResumeId', () => ({ useDefaultResumeId: () => 'def' }));
vi.mock('@/services', () => ({
  useActiveModelCapabilities: vi.fn(),
  useDocumentText: vi.fn(),
  useDocuments: () => ({
    data: [{ _id: 'fit' }, { _id: 'def' }],
    isLoading: false,
  }),
  useJobResumePick: () => ({ data: null, isLoading: false }),
}));
vi.mock('@/store/session-store', () => ({
  useSessionStore: (sel: (s: Record<string, unknown>) => unknown) =>
    sel({ applicationApply: { applyForId: 'app-1', applySeedResumeId: 'fit' } }),
}));

const app = (id: string) => ({ id, jobUrl: '', baseResumeId: null }) as unknown as Application;

describe('useSeedResume without an apply URL', () => {
  it("keeps this application's handed-off best-fit résumé", () => {
    const { result } = renderHook(() => useSeedResume(app('app-1')));
    expect(result.current.id).toBe('fit');
  });
  it("ignores another application's seed", () => {
    const { result } = renderHook(() => useSeedResume(app('app-2')));
    expect(result.current.id).toBe('def');
  });
});
