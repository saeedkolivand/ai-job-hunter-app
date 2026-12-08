import type { AchievementFact } from '@ajh/shared';

import type { AppClient } from '../../app-client';

/** In-memory achievement facts so the renderer/tests run offline; each mock client starts empty. */
export function createMockAchievementFacts(): AppClient['achievementFacts'] {
  const rows: AchievementFact[] = [];
  return {
    list: async () => [...rows],
    save: async (req) => {
      const now = Date.now();
      const existing = req.id ? rows.find((r) => r.id === req.id) : undefined;
      if (req.id && !existing) throw new Error('achievement fact not found');
      const fact: AchievementFact = {
        id: existing?.id ?? `fact-${now}-${Math.random().toString(36).slice(2, 10)}`,
        company: req.company.trim(),
        title: req.title.trim(),
        text: req.text.trim(),
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      if (existing) rows.splice(rows.indexOf(existing), 1, fact);
      else rows.push(fact);
      return fact;
    },
    remove: async (id) => {
      const i = rows.findIndex((r) => r.id === id);
      if (i >= 0) rows.splice(i, 1);
    },
  };
}
