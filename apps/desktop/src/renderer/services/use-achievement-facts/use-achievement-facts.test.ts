import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, waitFor } from '@testing-library/react';

import type { AchievementFact } from '@ajh/shared/ipc';

import {
  createMockClient,
  exerciseServiceHooks,
  makeQueryClient,
  renderHookWithClient,
} from '@/test-support';

import { keys } from '../query-client';
import * as mod from './use-achievement-facts';
import {
  useAchievementFacts,
  useRemoveAchievementFact,
  useSaveAchievementFact,
} from './use-achievement-facts';

afterEach(() => vi.restoreAllMocks());

const fact = (id: string): AchievementFact => ({
  id,
  company: 'Acme',
  title: 'Lead',
  text: 'Cut load time 40%',
  createdAt: 1,
  updatedAt: 1,
});

describe('use-achievement-facts hooks', () => {
  it('renders every exported hook without crashing', async () => {
    await exerciseServiceHooks(mod);
  });

  it('useAchievementFacts lists through api.achievementFacts.list', async () => {
    const list = vi.fn().mockResolvedValue([fact('a')]);
    const client = createMockClient({ 'achievementFacts.list': list });
    const { result } = renderHookWithClient(() => useAchievementFacts(), { client });
    await waitFor(() => expect(result.current.data).toEqual([fact('a')]));
  });

  it('useSaveAchievementFact sends the trimmed payload and invalidates the list', async () => {
    const save = vi.fn().mockResolvedValue(fact('a'));
    const client = createMockClient({ 'achievementFacts.save': save });
    const queryClient = makeQueryClient();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const { result } = renderHookWithClient(() => useSaveAchievementFact(), {
      client,
      queryClient,
    });
    await act(async () => {
      result.current.mutate({ company: ' Acme ', title: '', text: ' Cut load time 40% ' });
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(save).toHaveBeenCalledWith({ company: 'Acme', title: '', text: 'Cut load time 40%' });
    expect(invalidate).toHaveBeenCalledWith(
      expect.objectContaining({ queryKey: keys.achievementFacts.all })
    );
  });

  it.each([
    ['empty company', { company: '  ', title: '', text: 'x' }],
    ['empty text', { company: 'Ab', title: '', text: ' ' }],
    ['company over 120', { company: 'c'.repeat(121), title: '', text: 'x' }],
    ['title over 120', { company: 'Ab', title: 't'.repeat(121), text: 'x' }],
    ['text over 300', { company: 'Ab', title: '', text: 'x'.repeat(301) }],
  ])('useSaveAchievementFact rejects %s before IPC', async (_label, req) => {
    const save = vi.fn();
    const client = createMockClient({ 'achievementFacts.save': save });
    const { result } = renderHookWithClient(() => useSaveAchievementFact(), { client });
    await act(async () => {
      result.current.mutate(req);
    });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(save).not.toHaveBeenCalled();
  });

  it('useRemoveAchievementFact keeps the row visible while pending and when the delete fails', async () => {
    const queryClient = makeQueryClient();
    queryClient.setQueryData(keys.achievementFacts.all, [fact('a'), fact('b')]);
    let during: AchievementFact[] | undefined;
    const remove = vi.fn().mockImplementation(async () => {
      during = queryClient.getQueryData<AchievementFact[]>(keys.achievementFacts.all);
      throw new Error('boom');
    });
    const client = createMockClient({
      'achievementFacts.remove': remove,
      'achievementFacts.list': vi.fn().mockResolvedValue([fact('a'), fact('b')]),
    });
    const { result } = renderHookWithClient(
      () => ({ list: useAchievementFacts(), rm: useRemoveAchievementFact() }),
      { client, queryClient }
    );
    await act(async () => {
      result.current.rm.mutate('a');
    });
    await waitFor(() => expect(result.current.rm.isError).toBe(true));
    expect(during?.map((f) => f.id)).toEqual(['a', 'b']);
    expect(queryClient.getQueryData<AchievementFact[]>(keys.achievementFacts.all)).toHaveLength(2);
  });

  it('useRemoveAchievementFact invalidates the list after a successful delete', async () => {
    const remove = vi.fn().mockResolvedValue(undefined);
    const client = createMockClient({ 'achievementFacts.remove': remove });
    const queryClient = makeQueryClient();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const { result } = renderHookWithClient(() => useRemoveAchievementFact(), {
      client,
      queryClient,
    });
    await act(async () => {
      result.current.mutate('a');
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(invalidate).toHaveBeenCalledWith(
      expect.objectContaining({ queryKey: keys.achievementFacts.all })
    );
  });
});
