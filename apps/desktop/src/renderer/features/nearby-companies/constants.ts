import type { NearbyCompanyCategory } from '@ajh/shared';

export const CATEGORY_IDS = [
  'software',
  'engineering',
  'finance',
  'consulting',
  'manufacturing',
  'healthcare',
  'logistics',
  'any',
] as const satisfies readonly NearbyCompanyCategory[];

export const DEFAULT_RADIUS_KM = 10;
export const MIN_RADIUS_KM = 1;
export const MAX_RADIUS_KM = 50;

export type ViewMode = 'list' | 'map';
export type CompaniesTab = 'search' | 'saved';

export const VIEW_MODE_STORAGE_KEY = 'ajh.companies.viewMode';

/** The submitted search: center + radius + category. `null` until the first submit. */
export interface SubmittedSearch {
  lat: number;
  lon: number;
  radiusKm: number;
  category: NearbyCompanyCategory;
  label: string;
  /** ISO country of the picked suggestion; scopes the company-register lookups. */
  countryCode?: string;
}

/** Search-form state, lifted above the tab switch so Saved and back keeps it. */
export interface SearchDraft {
  location: string;
  center: { lat: number; lon: number; countryCode?: string } | null;
  radius: number;
  category: NearbyCompanyCategory;
}

export const INITIAL_DRAFT: SearchDraft = {
  location: '',
  center: null,
  radius: DEFAULT_RADIUS_KM,
  category: 'software',
};

/** The backend's message for an overloaded Overpass (`AppError::RateLimited` serialises as a plain string). */
export const OVERPASS_BUSY_PATTERN = /busy/i;

export const SPLIT_WIDTH_STORAGE_KEY = 'ajh.companies.splitWidth';
export const SPLIT_MIN_PX = 320;
export const SPLIT_MAX_PX = 760;
export const SPLIT_DEFAULT_PX = 440;
