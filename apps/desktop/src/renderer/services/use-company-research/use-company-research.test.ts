import { describe, expect, it, vi } from 'vitest';
import { act, waitFor } from '@testing-library/react';

import { createMockClient, renderHookWithClient } from '@/test-support';

import { keys } from '../query-client';
import {
  useCompanyResearch,
  useCompanyResearchRunning,
  useRunCompanyResearch,
} from './use-company-research';

const research = {
  fetchedAt: 5,
  website: 'https://acme.example',
  pagesVisited: [],
  brief: null,
  fit: null,
  openRoles: null,
  facts: null,
  news: [],
  github: null,
  warnings: [],
};

describe('company research service hooks', () => {
  it('useCompanyResearch reads the cache through companyResearch.get', async () => {
    const get = vi.fn().mockResolvedValue(null);
    const { result } = renderHookWithClient(() => useCompanyResearch(4), {
      client: createMockClient({ 'companyResearch.get': get }),
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(get).toHaveBeenCalledWith(4);
    expect(result.current.data).toBeNull();
  });

  it('run forwards the résumé id, writes the cache and reports in-flight state', async () => {
    const run = vi.fn().mockResolvedValue(research);
    const { result, queryClient } = renderHookWithClient(
      () => ({ run: useRunCompanyResearch(4), running: useCompanyResearchRunning(4) }),
      { client: createMockClient({ 'companyResearch.run': run }) }
    );
    expect(result.current.running).toBe(false);
    let release: (value: typeof research) => void = () => {};
    run.mockReturnValueOnce(new Promise<typeof research>((resolve) => (release = resolve)));
    let pending: Promise<unknown> = Promise.resolve();
    act(() => {
      pending = result.current.run.mutateAsync('doc-1');
    });
    await waitFor(() => expect(result.current.running).toBe(true));
    await act(async () => {
      release(research);
      await pending;
    });
    expect(run).toHaveBeenCalledWith(4, 'doc-1');
    expect(queryClient.getQueryData(keys.companyResearch.detail(4))).toEqual(research);
    await waitFor(() => expect(result.current.running).toBe(false));
  });
});
