import type {
  CompanyInput,
  LookupWarning,
  LookupWarningCode,
  NearbyCompany,
  NearbyCompanyCategory,
} from '@ajh/shared';
import type { TFunction } from '@ajh/translations';

import { CATEGORY_IDS, OVERPASS_BUSY_PATTERN } from '../constants';

/**
 * Title-case a raw OSM tag value: `"estate_agent"` -> `"Estate agent"`. Short values are
 * acronyms (`"it"` -> `"IT"`), so they are upper-cased instead.
 */
export function humanizeTag(value: string): string {
  const spaced = value.replace(/[_-]+/g, ' ').trim();
  if (spaced.length <= 3) return spaced.toUpperCase();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/** Label of a company's own OSM category (`office=it` -> "IT"), as shown in the legend. */
export function ownCategoryLabel(tag: string): string {
  return humanizeTag(tag.split('=')[1] ?? tag);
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
  return humanizeTag(matchedTag.split('=')[1] ?? matchedTag);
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

/** `tel:` URL only for digits, `+`, spaces and dashes (>= 3 digits), else `null`. */
export function safeTel(phone: string | null | undefined): string | null {
  const p = phone?.trim();
  if (!p || !/^\+?[\d -]+$/.test(p) || (p.match(/\d/g)?.length ?? 0) < 3) return null;
  return `tel:${p.replace(/ /g, '')}`;
}

/** Hunter confidence band: 90+ high, 70-89 medium, below low; `null` when the source gave none. */
export function confidenceBand(c: number | null | undefined): 'High' | 'Medium' | 'Low' | null {
  if (typeof c !== 'number') return null;
  return c >= 90 ? 'High' : c >= 70 ? 'Medium' : 'Low';
}

/** Translation key for Hunter's own verdict on an address; `null` = say nothing (never a bare "verified"). */
export function verificationKey(v: string | null | undefined): string | null {
  if (v === 'valid') return 'companies.contacts.verificationValid';
  if (v === 'accept_all') return 'companies.contacts.verificationCatchAll';
  return null;
}

const SOURCE_KEYS = {
  website: 'companies.contacts.sourceWebsite',
  hunter: 'companies.contacts.sourceHunter',
  registry: 'companies.contacts.sourceRegistry',
  wikidata: 'companies.contacts.sourceWikidata',
  osm: 'companies.contacts.sourceOsm',
  manual: 'companies.contacts.sourceManual',
} as const;

/** Translation key of a lookup or saved contact's source badge. */
export const sourceKey = (s: keyof typeof SOURCE_KEYS) => SOURCE_KEYS[s];

const WARNING_KEYS: Record<LookupWarningCode, `companies.contacts.warning.${LookupWarningCode}`> = {
  timeBudget: 'companies.contacts.warning.timeBudget',
  portNotAllowed: 'companies.contacts.warning.portNotAllowed',
  robotsDisallowed: 'companies.contacts.warning.robotsDisallowed',
  robotsUnreadable: 'companies.contacts.warning.robotsUnreadable',
  pageFailed: 'companies.contacts.warning.pageFailed',
  extractionFailed: 'companies.contacts.warning.extractionFailed',
  invalidWebsite: 'companies.contacts.warning.invalidWebsite',
  sourceTimedOut: 'companies.contacts.warning.sourceTimedOut',
  sourceFailed: 'companies.contacts.warning.sourceFailed',
  keyInvalid: 'companies.contacts.warning.keyInvalid',
  rateLimited: 'companies.contacts.warning.rateLimited',
  accessRefused: 'companies.contacts.warning.accessRefused',
  ambiguousMatch: 'companies.contacts.warning.ambiguousMatch',
  officersIncomplete: 'companies.contacts.warning.officersIncomplete',
  namesNoProvider: 'companies.contacts.warning.namesNoProvider',
  namesTimedOut: 'companies.contacts.warning.namesTimedOut',
  namesFailed: 'companies.contacts.warning.namesFailed',
};

/** Translation key of a lookup warning (exhaustive: a new backend code fails typecheck here). */
export const warningKey = (code: LookupWarningCode) => WARNING_KEYS[code];

/** A lookup warning as one localized line; `detail` is an untranslated diagnostic, shown in brackets. */
export function warningText(t: TFunction, w: LookupWarning): string {
  const text = t(warningKey(w.code), { source: w.source ?? '', detail: w.detail ?? '' });
  return w.detail && w.code !== 'timeBudget' ? `${text} (${w.detail})` : text;
}
