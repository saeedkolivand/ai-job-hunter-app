import { afterEach, describe, expect, it, vi } from 'vitest';
import type { QueryClient } from '@tanstack/react-query';
import { act, waitFor } from '@testing-library/react';

import { usePreferencesStore } from '@/store/preferences-store';
import { createMockClient, exerciseServiceHooks, renderHookWithClient } from '@/test-support';

import * as mod from './use-match';

const { useJobAdTextMatchScore, useBestFit, useSetJobResumePick, useClearJobResumePick } = mod;

describe('use-match services', () => {
  it('renders every exported hook without crashing', async () => {
    await exerciseServiceHooks(mod);
  });
});

// ── useJobAdTextMatchScore — the Score tab's semantic gate ─────────────────────
//
// `match:text` used to hardcode semantic scoring OFF; it now reads the SAME
// `semanticScoring` app preference the Jobs page's `useJobMatchScore` does.
// These pin the two things a preference-gated IPC call can get wrong: the
// flag reaching the actual request, and the query key changing WITH it (so a
// keyword-only result cached under one preference is never served back under
// the other — see `keys.match.textScore`'s doc).

afterEach(() => {
  usePreferencesStore.setState({ semanticScoring: false });
  vi.restoreAllMocks();
});

describe('useJobAdTextMatchScore — semantic preference threading', () => {
  it('threads semanticScoringEnabled: true through to the IPC call when the preference is on', async () => {
    usePreferencesStore.setState({ semanticScoring: true });
    const text = vi.fn().mockResolvedValue({
      resumeId: 'resume-1',
      jobId: 'job-ad-text:x',
      ats: 60,
      semantic: 80,
      combined: 74,
      gaps: [],
      recommendations: [],
      scoreSource: 'combined',
    });
    const client = createMockClient({ 'match.text': text });

    renderHookWithClient(() => useJobAdTextMatchScore('resume-1', 'a real job posting'), {
      client,
    });

    await waitFor(() => expect(text).toHaveBeenCalledTimes(1));
    expect(text).toHaveBeenCalledWith(
      expect.objectContaining({ resumeId: 'resume-1', semanticScoringEnabled: true })
    );
  });

  it('threads semanticScoringEnabled: false through when the preference is off (the default)', async () => {
    usePreferencesStore.setState({ semanticScoring: false });
    const text = vi.fn().mockResolvedValue({
      resumeId: 'resume-1',
      jobId: 'job-ad-text:x',
      ats: 60,
      semantic: 0,
      combined: 60,
      gaps: [],
      recommendations: [],
      scoreSource: 'keyword',
    });
    const client = createMockClient({ 'match.text': text });

    renderHookWithClient(() => useJobAdTextMatchScore('resume-1', 'a real job posting'), {
      client,
    });

    await waitFor(() => expect(text).toHaveBeenCalledTimes(1));
    expect(text).toHaveBeenCalledWith(expect.objectContaining({ semanticScoringEnabled: false }));
  });

  it('re-fires the IPC call when the preference flips — never serves a stale cache entry from the other preference', async () => {
    // Same resumeId/jobText both times: if the query key did not include the
    // preference, the second render would hit the FIRST call's cached result
    // instead of firing a fresh (correctly-flagged) request.
    const text = vi.fn().mockResolvedValue({
      resumeId: 'resume-1',
      jobId: 'job-ad-text:x',
      ats: 60,
      semantic: 0,
      combined: 60,
      gaps: [],
      recommendations: [],
      scoreSource: 'keyword',
    });
    const client = createMockClient({ 'match.text': text });

    usePreferencesStore.setState({ semanticScoring: false });
    const { rerender } = renderHookWithClient(
      () => useJobAdTextMatchScore('resume-1', 'a real job posting'),
      { client }
    );
    await waitFor(() => expect(text).toHaveBeenCalledTimes(1));

    usePreferencesStore.setState({ semanticScoring: true });
    rerender();

    await waitFor(() => expect(text).toHaveBeenCalledTimes(2));
    expect(text).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ semanticScoringEnabled: true })
    );
  });
});

const FIT = { resumeId: 'r1', resumeTitle: 'CV', score: 80, picked: false, perResume: [] };

describe('useBestFit', () => {
  it('does not invoke without a jobId or when disabled', async () => {
    const bestFit = vi.fn().mockResolvedValue(FIT);
    const client = createMockClient({ 'match.bestFit': bestFit });
    renderHookWithClient(() => useBestFit('', undefined), { client });
    renderHookWithClient(() => useBestFit('job-1', undefined, false), { client });
    await new Promise((r) => setTimeout(r, 20));
    expect(bestFit).not.toHaveBeenCalled();
  });

  it('threads the semantic flag and keys the cache on it', async () => {
    const bestFit = vi.fn().mockResolvedValue(FIT);
    const client = createMockClient({ 'match.bestFit': bestFit });
    usePreferencesStore.setState({ semanticScoring: false });
    const { rerender } = renderHookWithClient(() => useBestFit('job-1', 'https://x.test/1'), {
      client,
    });
    await waitFor(() => expect(bestFit).toHaveBeenCalledTimes(1));
    expect(bestFit).toHaveBeenCalledWith({
      jobId: 'job-1',
      jobUrl: 'https://x.test/1',
      semanticScoringEnabled: false,
    });
    usePreferencesStore.setState({ semanticScoring: true });
    rerender();
    await waitFor(() => expect(bestFit).toHaveBeenCalledTimes(2));
    expect(bestFit).toHaveBeenLastCalledWith(
      expect.objectContaining({ semanticScoringEnabled: true })
    );
  });
});

type MockClient = ReturnType<typeof createMockClient>;
interface Harness {
  queryClient: QueryClient;
  call: () => Promise<unknown>;
}
interface Case {
  name: string;
  method: string;
  setup: (client: MockClient) => Harness;
}

// Each case renders its own hook with typed args; only the assertions are shared.
const cases: Case[] = [
  {
    name: 'useSetJobResumePick',
    method: 'match.setPick',
    setup: (client) => {
      const { result, queryClient } = renderHookWithClient(() => useSetJobResumePick(), { client });
      return {
        queryClient,
        call: () => result.current.mutateAsync({ jobUrl: 'u', resumeId: 'r1' }),
      };
    },
  },
  {
    name: 'useClearJobResumePick',
    method: 'match.clearPick',
    setup: (client) => {
      const { result, queryClient } = renderHookWithClient(() => useClearJobResumePick(), {
        client,
      });
      return { queryClient, call: () => result.current.mutateAsync('u') };
    },
  },
];

describe.each(cases)('$name', ({ method, setup }) => {
  it('invalidates the match queries on success', async () => {
    const { queryClient, call } = setup(
      createMockClient({ [method]: vi.fn().mockResolvedValue(undefined) })
    );
    const spy = vi.spyOn(queryClient, 'invalidateQueries');
    await act(async () => {
      await call();
    });
    expect(spy).toHaveBeenCalledWith({ queryKey: ['match'] });
  });

  it('surfaces a rejection and does not invalidate', async () => {
    const { queryClient, call } = setup(
      createMockClient({ [method]: vi.fn().mockRejectedValue(new Error('nope')) })
    );
    const spy = vi.spyOn(queryClient, 'invalidateQueries');
    await act(async () => {
      await expect(call()).rejects.toThrow('nope');
    });
    expect(spy).not.toHaveBeenCalled();
  });
});

describe('pick write serialization', () => {
  it('runs overlapping writes for one job in order, so the last selection wins', async () => {
    const order: string[] = [];
    let releaseFirst: () => void = () => {};
    const setPick = vi.fn(({ resumeId }: { resumeId: string }) => {
      order.push(`start:${resumeId}`);
      return resumeId === 'a'
        ? new Promise<void>((r) => {
            releaseFirst = () => {
              order.push('end:a');
              r();
            };
          })
        : Promise.resolve();
    });
    const { result } = renderHookWithClient(() => useSetJobResumePick('https://x.test/1'), {
      client: createMockClient({ 'match.setPick': setPick }),
    });
    let p1: Promise<unknown> = Promise.resolve();
    let p2: Promise<unknown> = Promise.resolve();
    act(() => {
      p1 = result.current.mutateAsync({ jobUrl: 'https://x.test/1', resumeId: 'a' });
      p2 = result.current.mutateAsync({ jobUrl: 'https://x.test/1', resumeId: 'b' });
    });
    await waitFor(() => expect(setPick).toHaveBeenCalledTimes(1));
    await new Promise((r) => setTimeout(r, 20));
    expect(order).toEqual(['start:a']);
    await act(async () => {
      releaseFirst();
      await Promise.all([p1, p2]);
    });
    expect(order).toEqual(['start:a', 'end:a', 'start:b']);
  });
});
