import { describe, expect, it, vi } from 'vitest';

import { _registerClient } from '../app-client';
import { createMockClient } from '../mock-client';
import { loadFactsForResume } from './achievement-facts';

const fact = (company: string) => ({
  id: company,
  company,
  title: 'Lead',
  text: 'Cut load time by 40%',
  createdAt: 1,
  updatedAt: 1,
});

describe('loadFactsForResume', () => {
  it('returns only the facts whose company the résumé names', async () => {
    const list = vi.fn().mockResolvedValue([fact('Acme'), fact('Elsewhere')]);
    _registerClient(createMockClient({ achievementFacts: { list } }));
    const got = await loadFactsForResume('Lead at Acme, 2021');
    expect(got.map((f) => f.company)).toEqual(['Acme']);
  });

  it('degrades to no facts, without throwing, when the store read rejects', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const list = vi.fn().mockRejectedValue(new Error('store unavailable'));
    _registerClient(createMockClient({ achievementFacts: { list } }));
    await expect(loadFactsForResume('Lead at Acme')).resolves.toEqual([]);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
