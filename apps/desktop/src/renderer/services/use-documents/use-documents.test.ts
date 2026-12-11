import { describe, expect, it, vi } from 'vitest';
import type { QueryClient } from '@tanstack/react-query';
import { act, waitFor } from '@testing-library/react';

import { createMockClient, exerciseServiceHooks, renderHookWithClient } from '@/test-support';

import { keys } from '../query-client';
import { useBestFit } from '../use-match';
import * as mod from './use-documents';

describe('use-documents services', () => {
  it('renders every exported hook without crashing', async () => {
    await exerciseServiceHooks(mod);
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
    name: 'useSetDocumentBase',
    method: 'documents.setBase',
    setup: (client) => {
      const { result, queryClient } = renderHookWithClient(() => mod.useSetDocumentBase(), {
        client,
      });
      return { queryClient, call: () => result.current.mutateAsync({ id: 'd1', isBase: true }) };
    },
  },
  {
    name: 'useSetDocumentTitle',
    method: 'documents.setTitle',
    setup: (client) => {
      const { result, queryClient } = renderHookWithClient(() => mod.useSetDocumentTitle(), {
        client,
      });
      return { queryClient, call: () => result.current.mutateAsync({ id: 'd1', title: 'T' }) };
    },
  },
  {
    name: 'useSetDefaultDocument',
    method: 'documents.setDefault',
    setup: (client) => {
      const { result, queryClient } = renderHookWithClient(() => mod.useSetDefaultDocument(), {
        client,
      });
      return { queryClient, call: () => result.current.mutateAsync('d1') };
    },
  },
  {
    name: 'useRemoveDocument',
    method: 'documents.remove',
    setup: (client) => {
      const { result, queryClient } = renderHookWithClient(() => mod.useRemoveDocument(), {
        client,
      });
      return { queryClient, call: () => result.current.mutateAsync('d1') };
    },
  },
];

describe.each(cases)('$name', ({ method, setup }) => {
  it('invalidates the documents list and match queries on success', async () => {
    const { queryClient, call } = setup(
      createMockClient({ [method]: vi.fn().mockResolvedValue(undefined) })
    );
    const spy = vi.spyOn(queryClient, 'invalidateQueries');
    await act(async () => {
      await call();
    });
    expect(spy).toHaveBeenCalledWith({ queryKey: keys.documents.all });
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

describe('best-fit cache vs base-set changes', () => {
  it.each([
    ['setDefault', 'documents.setDefault', () => mod.useSetDefaultDocument()],
    ['remove', 'documents.remove', () => mod.useRemoveDocument()],
  ])('%s refetches a mounted best fit', async (_n, method, useMutationHook) => {
    const bestFit = vi.fn().mockResolvedValue({ resumeId: 'old' });
    const { result } = renderHookWithClient(
      () => ({ fit: useBestFit('job-1', 'https://x.test/1'), m: useMutationHook() }),
      {
        client: createMockClient({
          'match.bestFit': bestFit,
          [method]: vi.fn().mockResolvedValue(undefined),
        }),
      }
    );
    await waitFor(() => expect(bestFit).toHaveBeenCalledTimes(1));
    await act(async () => {
      await result.current.m.mutateAsync('d1');
    });
    await waitFor(() => expect(bestFit).toHaveBeenCalledTimes(2));
  });
});
