import { describe, expect, it, vi } from 'vitest';
import type { QueryClient } from '@tanstack/react-query';
import { act } from '@testing-library/react';

import { createMockClient, exerciseServiceHooks, renderHookWithClient } from '@/test-support';

import { keys } from '../query-client';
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
