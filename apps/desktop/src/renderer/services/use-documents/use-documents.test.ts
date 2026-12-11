import { describe, expect, it, vi } from 'vitest';
import { act } from '@testing-library/react';

import { createMockClient, exerciseServiceHooks, renderHookWithClient } from '@/test-support';

import { keys } from '../query-client';
import * as mod from './use-documents';

describe('use-documents services', () => {
  it('renders every exported hook without crashing', async () => {
    await exerciseServiceHooks(mod);
  });
});

describe.each([
  [
    'useSetDocumentBase',
    'documents.setBase',
    () => mod.useSetDocumentBase(),
    { id: 'd1', isBase: true },
  ],
  [
    'useSetDocumentTitle',
    'documents.setTitle',
    () => mod.useSetDocumentTitle(),
    { id: 'd1', title: 'T' },
  ],
] as const)('%s', (_name, method, hook, arg) => {
  const run = (r: unknown) =>
    (r as { mutateAsync: (a: unknown) => Promise<unknown> }).mutateAsync(arg);

  it('invalidates the documents list and match queries on success', async () => {
    const client = createMockClient({ [method]: vi.fn().mockResolvedValue(undefined) });
    const { result, queryClient } = renderHookWithClient(hook as () => never, { client });
    const spy = vi.spyOn(queryClient, 'invalidateQueries');
    await act(async () => {
      await run(result.current);
    });
    expect(spy).toHaveBeenCalledWith({ queryKey: keys.documents.all });
    expect(spy).toHaveBeenCalledWith({ queryKey: ['match'] });
  });

  it('surfaces a rejection and does not invalidate', async () => {
    const client = createMockClient({ [method]: vi.fn().mockRejectedValue(new Error('nope')) });
    const { result, queryClient } = renderHookWithClient(hook as () => never, { client });
    const spy = vi.spyOn(queryClient, 'invalidateQueries');
    await act(async () => {
      await expect(run(result.current)).rejects.toThrow('nope');
    });
    expect(spy).not.toHaveBeenCalled();
  });
});
