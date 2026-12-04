import type { NearbyCompany } from '@ajh/shared';

/** Distinct colour slots for the most frequent categories; everything else shares the last. */
export const TOP_CATEGORIES = 5;
export const OTHER_KEY = '__other';

export interface CategoryEntry {
  /** OSM `key=value` tag, or `OTHER_KEY` for the grey bucket. */
  key: string;
  /** 0..TOP_CATEGORIES-1 for the top categories, TOP_CATEGORIES for "other". */
  slot: number;
  count: number;
}

export interface Categories {
  entries: CategoryEntry[];
  keyOf: (c: NearbyCompany) => string;
  slotOf: (c: NearbyCompany) => number;
}

/** Top-N categories by frequency (ties by first appearance); the rest fold into "other". */
export function buildCategories(companies: readonly NearbyCompany[]): Categories {
  const counts = new Map<string, number>();
  for (const c of companies) counts.set(c.category, (counts.get(c.category) ?? 0) + 1);
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, TOP_CATEGORIES);
  const slots = new Map(top.map(([key], i) => [key, i]));
  const entries: CategoryEntry[] = top.map(([key, count], slot) => ({ key, slot, count }));
  const other = companies.length - top.reduce((n, [, count]) => n + count, 0);
  if (other > 0) entries.push({ key: OTHER_KEY, slot: TOP_CATEGORIES, count: other });
  return {
    entries,
    keyOf: (c) => (slots.has(c.category) ? c.category : OTHER_KEY),
    slotOf: (c) => slots.get(c.category) ?? TOP_CATEGORIES,
  };
}
