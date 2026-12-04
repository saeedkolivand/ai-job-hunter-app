import { describe, expect, it } from 'vitest';

import type { NearbyCompany } from '@ajh/shared';
import type { TFunction } from '@ajh/translations';

import { categoryLabel, companyKey, isOverpassBusy, ownCategoryLabel, safeTel } from './helpers';

const t = ((key: string) => `T:${key}`) as unknown as TFunction;

describe('safeTel', () => {
  it.each([
    ['+49 30 1234567', 'tel:+49301234567'],
    ['030-123456', 'tel:030-123456'],
    ['  123  ', 'tel:123'],
  ])('accepts %j', (raw, out) => expect(safeTel(raw)).toBe(out));

  it.each([
    'javascript:alert(1)',
    '+49 (0)30 123',
    '12',
    '+-',
    'tel:123456',
    '123;456',
    '123\n456',
    '',
    null,
    undefined,
  ])('rejects %j', (raw) => expect(safeTel(raw)).toBeNull());
});

describe('categoryLabel', () => {
  it('uses the translated bucket for a specific request', () => {
    expect(categoryLabel(t, 'finance', 'office=insurance')).toBe('T:companies.categories.finance');
  });
  it('humanizes the matched tag value for "any"', () => {
    expect(categoryLabel(t, 'any', 'office=estate_agent')).toBe('Estate agent');
    // Short tag values are acronyms.
    expect(categoryLabel(t, 'any', 'it')).toBe('IT');
    expect(ownCategoryLabel('office=it')).toBe('IT');
    expect(ownCategoryLabel('office=company')).toBe('Company');
    expect(categoryLabel(t, 'any', 'office=')).toBe('');
  });
});

describe('isOverpassBusy', () => {
  it('matches string and Error messages case-insensitively', () => {
    expect(isOverpassBusy('Overpass is BUSY')).toBe(true);
    expect(isOverpassBusy(new Error('server busy'))).toBe(true);
  });
  it('rejects other failures and non-string values', () => {
    expect(isOverpassBusy(new Error('timeout'))).toBe(false);
    expect(isOverpassBusy({ message: 'busy' })).toBe(false);
    expect(isOverpassBusy(undefined)).toBe(false);
  });
});

describe('companyKey', () => {
  const c = { name: 'Acme', lat: 1.234567, lon: 2.5 } as NearbyCompany;
  it('rounds coordinates to 5 decimals and distinguishes branches', () => {
    expect(companyKey(c)).toBe('Acme|1.23457|2.50000');
    expect(companyKey({ ...c, lat: 1.3 })).not.toBe(companyKey(c));
  });
});
