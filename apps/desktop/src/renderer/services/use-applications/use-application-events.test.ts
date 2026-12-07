import { describe, expect, it, vi } from 'vitest';
import { act } from '@testing-library/react';

import {
  createMockClient,
  exerciseServiceHooks,
  makeQueryClient,
  renderHookWithClient,
} from '@/test-support';

import { keys } from '../query-client';
import * as useApplicationsModule from './use-applications';
import { useApplicationEvents, useSetApplicationStatus } from './use-applications';

describe('use-applications service hooks smoke', () => {
  it('renders every hook without throwing and exercises mutations', async () => {
    await exerciseServiceHooks(useApplicationsModule);
  });
});

describe('useApplicationEvents', () => {
  it('invalidates applications.all when the onChanged listener fires', async () => {
    // Capture the listener registered via api.applications.onChanged so we can
    // fire it manually — simulates the Tauri event arriving from the bridge.
    let capturedListener: ((event: unknown) => void) | null = null;
    const onChanged = vi.fn((cb: (event: unknown) => void) => {
      capturedListener = cb;
      return () => {};
    });

    const client = createMockClient({
      'applications.onChanged': onChanged,
    });
    const queryClient = makeQueryClient();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');

    renderHookWithClient(() => useApplicationEvents(), { client, queryClient });

    expect(onChanged).toHaveBeenCalledTimes(1);

    // Fire the event.
    await act(async () => {
      capturedListener?.({ id: 'app-1', action: 'created' });
      await Promise.resolve();
    });

    expect(invalidate).toHaveBeenCalledWith(
      expect.objectContaining({ queryKey: keys.applications.all })
    );
  });

  it('invalidates postings.all when the onChanged listener fires', async () => {
    let capturedListener: ((event: unknown) => void) | null = null;
    const onChanged = vi.fn((cb: (event: unknown) => void) => {
      capturedListener = cb;
      return () => {};
    });

    const client = createMockClient({
      'applications.onChanged': onChanged,
    });
    const queryClient = makeQueryClient();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');

    renderHookWithClient(() => useApplicationEvents(), { client, queryClient });

    await act(async () => {
      capturedListener?.({ id: 'app-2', action: 'created' });
      await Promise.resolve();
    });

    expect(invalidate).toHaveBeenCalledWith(
      expect.objectContaining({ queryKey: keys.postings.all })
    );
  });

  it('both applications.all and postings.all are invalidated in a single event', async () => {
    let capturedListener: ((event: unknown) => void) | null = null;
    const onChanged = vi.fn((cb: (event: unknown) => void) => {
      capturedListener = cb;
      return () => {};
    });

    const client = createMockClient({
      'applications.onChanged': onChanged,
    });
    const queryClient = makeQueryClient();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');

    renderHookWithClient(() => useApplicationEvents(), { client, queryClient });

    await act(async () => {
      capturedListener?.({ id: 'app-3', action: 'imported' });
      await Promise.resolve();
    });

    const calledKeys = invalidate.mock.calls.map((c) => (c[0] as { queryKey: unknown }).queryKey);
    expect(calledKeys).toContainEqual(keys.applications.all);
    expect(calledKeys).toContainEqual(keys.postings.all);
    // The open Insights report is derived from the applications table.
    expect(calledKeys).toContainEqual(keys.insights.outcomes);
    // A company page's overview counts this company's applications (#1624).
    expect(calledKeys).toContainEqual(keys.companyOverview.all);
    // Exactly four invalidations per event — no extra side-effects.
    expect(invalidate).toHaveBeenCalledTimes(4);
  });

  it('forwards the event to the optional onChanged callback', async () => {
    let capturedListener: ((event: unknown) => void) | null = null;
    const onChanged = vi.fn((cb: (event: unknown) => void) => {
      capturedListener = cb;
      return () => {};
    });

    const client = createMockClient({
      'applications.onChanged': onChanged,
    });
    const externalHandler = vi.fn();
    const queryClient = makeQueryClient();

    renderHookWithClient(() => useApplicationEvents(externalHandler), { client, queryClient });

    const event = { id: 'app-4', action: 'updated' };
    await act(async () => {
      capturedListener?.(event);
      await Promise.resolve();
    });

    expect(externalHandler).toHaveBeenCalledWith(event);
  });

  it('unsubscribes on unmount so no stale listener leaks', () => {
    const off = vi.fn();
    const onChanged = vi.fn(() => off);

    const client = createMockClient({
      'applications.onChanged': onChanged,
    });
    const { unmount } = renderHookWithClient(() => useApplicationEvents(), { client });

    unmount();

    expect(off).toHaveBeenCalledTimes(1);
  });
});

describe('useSetApplicationStatus', () => {
  it('rejects and fires onError when the command resolves { error }', async () => {
    const setStatus = vi.fn().mockResolvedValue({ error: 'not found' });
    const client = createMockClient({ 'applications.setStatus': setStatus });
    const { result } = renderHookWithClient(() => useSetApplicationStatus(), { client });
    const onSuccess = vi.fn();
    const onError = vi.fn();
    act(() => {
      result.current.mutate({ id: 'a1', status: 'applied' }, { onSuccess, onError });
    });
    await vi.waitFor(() => expect(onError).toHaveBeenCalledTimes(1));
    expect(onSuccess).not.toHaveBeenCalled();
  });
});
