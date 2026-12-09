import { describe, expect, it } from 'vitest';

import { createMockAchievementFacts } from './achievementFacts';

const req = (company: string, title = '') => ({ company, title, text: 'Cut cost 40%' });

describe('mock achievementFacts', () => {
  it('lists in company, title order regardless of insertion order, case-insensitively', async () => {
    const api = createMockAchievementFacts();
    await api.save(req('Zeta'));
    await api.save(req('acme', 'Lead'));
    await api.save(req('Acme', 'Analyst'));
    const rows = await api.list();
    expect(rows.map((r) => `${r.company}/${r.title}`)).toEqual([
      'Acme/Analyst',
      'acme/Lead',
      'Zeta/',
    ]);
  });

  it('rejects a new fact past 200 but still allows updating one', async () => {
    const api = createMockAchievementFacts();
    for (let i = 0; i < 200; i += 1) await api.save(req(`Company ${i}`));
    await expect(api.save(req('One too many'))).rejects.toThrow();
    const [first] = await api.list();
    await expect(api.save({ ...req('Renamed'), id: first?.id })).resolves.toMatchObject({
      company: 'Renamed',
    });
    expect(await api.list()).toHaveLength(200);
  });
});
