import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

import type { Autopilot } from '@ajh/shared';

import { useApplyToFoundJob } from './use-apply-to-found-job';

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }));

const mockSetApplicationApply = vi.fn();
vi.mock('@/store/session-store', () => ({
  useSessionStore: (sel: (s: Record<string, unknown>) => unknown) =>
    sel({ setAutopilot: vi.fn(), setApplicationApply: mockSetApplicationApply }),
}));

vi.mock('@/services', () => ({
  useSaveFromPosting: () => ({ mutateAsync: vi.fn().mockResolvedValue({ id: 'app-1' }) }),
}));

const ap = { _id: 'ap-1', target: { boards: ['linkedin'] } } as unknown as Autopilot;
const job = { url: 'https://x.test/1', title: 'T', company: 'C', score: 80 };

describe('useApplyToFoundJob', () => {
  beforeEach(() => vi.clearAllMocks());

  it("seeds the wizard with the found job's best-fit base résumé", async () => {
    const { result } = renderHook(() => useApplyToFoundJob());
    await result.current({ ...job, baseResumeId: 'r-data' }, ap);
    const patch = mockSetApplicationApply.mock.calls[0]?.[0];
    expect(patch.applySeedResumeId).toBe('r-data');
    expect(patch).not.toHaveProperty('applySeedResume');
  });

  it('seeds nothing for a job that recorded no base résumé', async () => {
    const { result } = renderHook(() => useApplyToFoundJob());
    await result.current(job, ap);
    expect(mockSetApplicationApply.mock.calls[0]?.[0].applySeedResumeId).toBeNull();
  });
});
