import type { CompanyInput, NearbyCompany, NearbyCompanyCategory } from '@ajh/shared';
import type { TFunction } from '@ajh/translations';

import { CATEGORY_IDS, OVERPASS_BUSY_PATTERN } from '../constants';

/** Title-case a raw OSM tag value: `"it"` -> `"It"`, `"estate_agent"` -> `"Estate agent"`. */
function humanize(value: string): string {
  const spaced = value.replace(/[_-]+/g, ' ').trim();
  return spaced ? spaced.charAt(0).toUpperCase() + spaced.slice(1) : '';
}

/**
 * Category label for a result row: the requested bucket when it is specific,
 * otherwise (`any`) the matched OSM tag's value, humanized.
 */
export function categoryLabel(
  t: TFunction,
  requested: NearbyCompanyCategory,
  matchedTag: string
): string {
  if (requested !== 'any' && CATEGORY_IDS.includes(requested)) {
    return t(`companies.categories.${requested}`);
  }
  return humanize(matchedTag.split('=')[1] ?? matchedTag);
}

/** `NearbyCompany` -> the company payload `company_contacts_save` expects. */
export function toCompanyInput(c: NearbyCompany, categoryTag = c.category): CompanyInput {
  return {
    name: c.name,
    website: c.website ?? '',
    address: c.address ?? '',
    lat: c.lat,
    lon: c.lon,
    category: categoryTag,
    osmUrl: c.osmUrl,
  };
}

/** Whether a rejected search is the "Overpass busy" case (matched on the message; see constants). */
export function isOverpassBusy(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  return OVERPASS_BUSY_PATTERN.test(msg);
}

/** Stable React key for a result row (names repeat across branches). */
export function companyKey(c: NearbyCompany): string {
  return `${c.name}|${c.lat.toFixed(5)}|${c.lon.toFixed(5)}`;
}

/** Hunter confidence band: 90+ high, 70-89 medium, below low; `null` when the source gave none. */
export function confidenceBand(c: number | null | undefined): 'High' | 'Medium' | 'Low' | null {
  if (typeof c !== 'number') return null;
  return c >= 90 ? 'High' : c >= 70 ? 'Medium' : 'Low';
}
