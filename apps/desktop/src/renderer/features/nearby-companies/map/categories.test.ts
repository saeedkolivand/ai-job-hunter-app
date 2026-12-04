import { describe, expect, it } from 'vitest';

import type { NearbyCompany } from '@ajh/shared';

import { buildCategories, OTHER_KEY, TOP_CATEGORIES } from './categories';
import { defaultStyle, type MapStyle, styleById, thumbnailUrl } from './styles';

const co = (category: string) => ({ category }) as NearbyCompany;

describe('buildCategories', () => {
  it('gives the most frequent categories their own slot and folds the rest into other', () => {
    const tags = ['a', 'a', 'a', 'b', 'b', 'c', 'd', 'e', 'f', 'g'];
    const cats = buildCategories(tags.map(co));
    expect(cats.entries.map((e) => e.key)).toEqual(['a', 'b', 'c', 'd', 'e', OTHER_KEY]);
    expect(cats.entries.at(-1)).toEqual({ key: OTHER_KEY, slot: TOP_CATEGORIES, count: 2 });
    expect(cats.slotOf(co('a'))).toBe(0);
    expect(cats.slotOf(co('g'))).toBe(TOP_CATEGORIES);
    expect(cats.keyOf(co('f'))).toBe(OTHER_KEY);
  });

  it('has no other bucket when everything fits', () => {
    const cats = buildCategories([co('a'), co('b')]);
    expect(cats.entries.map((e) => e.key)).toEqual(['a', 'b']);
  });

  it('is empty for no companies', () => {
    expect(buildCategories([]).entries).toEqual([]);
  });
});

describe('map styles', () => {
  it('defaults to dark in a dark app and muted in a light one', () => {
    expect(defaultStyle(true).id).toBe('dark');
    expect(defaultStyle(false).id).toBe('muted');
    expect(styleById('nope')).toBeUndefined();
  });

  it('builds the real tile under the centre for OSM-hosted styles', () => {
    const std = styleById('standard') as MapStyle;
    expect(thumbnailUrl(std, 50.9375, 6.9603)).toBe(
      'https://tile.openstreetmap.org/11/1063/686.png'
    );
  });

  it('uses a bundled preview, never a tile host, for the off-osm.org styles', () => {
    for (const id of ['humanitarian', 'terrain'] as const) {
      const url = thumbnailUrl(styleById(id) as MapStyle, 50.9375, 6.9603);
      expect(url).not.toMatch(/^https?:/);
      expect(url).toMatch(/\.png$/);
    }
  });
});
