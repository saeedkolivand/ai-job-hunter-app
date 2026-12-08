import { describe, expect, it } from 'vitest';

import { AutopilotTargetSchema } from './autopilot.js';
import {
  MAX_SEARCH_LOCATIONS,
  MAX_SEARCH_PAIRS,
  MAX_SEARCH_QUERIES,
  ScrapeBoardsRequestSchema,
} from './scraping.js';

const titles = (n: number) => Array.from({ length: n }, (_, i) => `title ${i}`);
const places = (n: number) => Array.from({ length: n }, (_, i) => ({ location: `city ${i}` }));

const scrape = (extra: object) =>
  ScrapeBoardsRequestSchema.safeParse({ boards: ['linkedin'], ...extra });
const target = (extra: object) =>
  AutopilotTargetSchema.safeParse({ boards: ['linkedin'], ...extra });

describe.each([
  ['ScrapeBoardsRequestSchema', scrape],
  ['AutopilotTargetSchema', target],
])('%s multi-search caps', (_name, parse) => {
  it('pins the documented caps', () => {
    expect([MAX_SEARCH_QUERIES, MAX_SEARCH_LOCATIONS, MAX_SEARCH_PAIRS]).toEqual([5, 5, 12]);
  });

  it('accepts the edges: 5 titles with no location, and exactly 12 pairs', () => {
    expect(parse({ queries: titles(5) }).success).toBe(true);
    expect(parse({ queries: titles(3), locations: places(4) }).success).toBe(true);
  });

  it('rejects more than 5 titles or 5 locations', () => {
    expect(parse({ queries: titles(6) }).success).toBe(false);
    expect(parse({ queries: titles(1), locations: places(6) }).success).toBe(false);
  });

  it('rejects a grid over 12 pairs even when each list is within its own cap', () => {
    expect(parse({ queries: titles(5), locations: places(3) }).success).toBe(false);
    expect(parse({ queries: titles(4), locations: places(4) }).success).toBe(false);
  });

  it('rejects no title at all', () => {
    expect(parse({}).success).toBe(false);
    expect(parse({ queries: [] }).success).toBe(false);
  });

  it('validates a location entry', () => {
    expect(parse({ queries: ['a'], locations: [{ location: '' }] }).success).toBe(false);
    expect(
      parse({ queries: ['a'], locations: [{ location: 'Berlin', countryCode: 'DEU' }] }).success
    ).toBe(false);
    expect(
      parse({ queries: ['a'], locations: [{ location: 'Berlin', countryCode: 'de' }] }).success
    ).toBe(true);
  });

  it('still accepts the legacy single query/location/countryCode', () => {
    const r = parse({ query: 'rust', location: 'Berlin', countryCode: 'de' });
    expect(r.success).toBe(true);
  });

  it('counts the legacy fields against the cap too', () => {
    expect(parse({ query: 'rust', locations: places(5) }).success).toBe(true);
    expect(parse({ queries: titles(5), location: 'Berlin' }).success).toBe(true);
  });
});
