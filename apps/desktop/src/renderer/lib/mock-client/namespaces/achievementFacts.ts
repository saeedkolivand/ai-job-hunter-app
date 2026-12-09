import type { AchievementFact } from '@ajh/shared';

import type { AppClient } from '../../app-client';

/** Mirrors the store's `MAX_FACTS`. */
const MAX_FACTS = 200;

const byRole = (a: AchievementFact, b: AchievementFact) =>
  a.company.toLowerCase().localeCompare(b.company.toLowerCase()) ||
  a.title.toLowerCase().localeCompare(b.title.toLowerCase()) ||
  a.createdAt - b.createdAt;

/** In-memory achievement facts so the renderer/tests run offline; each mock client starts empty. */
export function createMockAchievementFacts(): AppClient['achievementFacts'] {
  const rows: AchievementFact[] = [];
  return {
    list: async () => [...rows].sort(byRole),
    save: async (req) => {
      const now = Date.now();
      const existing = req.id ? rows.find((r) => r.id === req.id) : undefined;
      if (req.id && !existing) throw new Error('achievement fact not found');
      if (!existing && rows.length >= MAX_FACTS) throw new Error('too many achievement facts');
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
