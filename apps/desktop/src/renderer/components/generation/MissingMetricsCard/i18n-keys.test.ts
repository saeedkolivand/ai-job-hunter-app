import { describe, expect, it } from 'vitest';

const locales = import.meta.glob<unknown>(
  '../../../../../../../packages/translations/src/locales/{en,de}/translation.json',
  { eager: true, import: 'default' }
);
const sources = import.meta.glob<string>(
  [
    './*.tsx',
    '../../../features/documents/components/AchievementFacts/{index,FactForm}.tsx',
    '!./*.test.tsx',
  ],
  { eager: true, query: '?raw', import: 'default' }
);
const locale = (l: string) => Object.entries(locales).find(([p]) => p.includes(`/${l}/`))?.[1];

const lookup = (tree: unknown, key: string) =>
  key
    .split('.')
    .reduce<unknown>(
      (n, k) => (n && typeof n === 'object' ? (n as Record<string, unknown>)[k] : undefined),
      tree
    );

describe('achievement-fact UI i18n keys', () => {
  const code = Object.values(sources).join('\n');
  // Literal keys, plus the dynamic `${error}` forms the two forms build.
  const keys = new Set<string>([...code.matchAll(/\bt\(\s*'([\w.]+)'/g)].map((m) => String(m[1])));
  for (const prefix of ['aiGenerate.missingMetrics', 'resumes.facts']) {
    for (const e of ['companyInvalid', 'required', 'saveFailed']) keys.add(`${prefix}.${e}`);
  }

  it('finds the keys', () => expect(keys.size).toBeGreaterThan(15));

  for (const l of ['en', 'de']) {
    it(`resolves every key in ${l}`, () => {
      const tree = locale(l);
      const missing = [...keys].filter((k) => typeof lookup(tree, k) !== 'string');
      expect(missing).toEqual([]);
    });
  }
});
