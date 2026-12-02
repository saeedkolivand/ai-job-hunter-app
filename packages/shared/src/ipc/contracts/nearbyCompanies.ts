/** Industry buckets the nearby-companies search accepts; each maps to a set of OpenStreetMap tags in Rust. */
export type NearbyCompanyCategory =
  | 'software'
  | 'engineering'
  | 'finance'
  | 'consulting'
  | 'manufacturing'
  | 'healthcare'
  | 'logistics'
  | 'any';

/** One organisation found on OpenStreetMap within the searched radius. Transient, never stored. */
export interface NearbyCompany {
  name: string;
  /** The matched OpenStreetMap tag as `key=value` (e.g. `office=it`). */
  category: string;
  lat: number;
  lon: number;
  /** Great-circle distance from the search centre, in km. */
  distanceKm: number;
  address?: string;
  /** OSM `addr:postcode`; omitted when absent. */
  postcode?: string;
  /** OSM `addr:city`; omitted when absent. */
  city?: string;
  /** Only ever an `http(s)://` URL. */
  website?: string;
  /** Contact email from the OSM `email` / `contact:email` tag (first of a `;` list); omitted when absent or malformed. */
  email?: string;
  /** Phone from the OSM `phone` / `contact:phone` tag (first of a `;` list); omitted when absent. */
  phone?: string;
  /** Link to the object's OpenStreetMap page. */
  osmUrl: string;
}

/** Result of {@link NearbyCompaniesContract.search}. */
export interface NearbyCompaniesSearchResult {
  companies: NearbyCompany[];
  /**
   * True when the reduced Photon fallback served the results: no website, email or phone, and at most 50 rows.
   */
  limited: boolean;
}

/** Arguments of {@link NearbyCompaniesContract.search}. */
export interface NearbyCompaniesSearchRequest {
  lat: number;
  lon: number;
  /** Clamped to 1-50 by the backend. */
  radiusKm: number;
  category: NearbyCompanyCategory;
}

/**
 * Nearby-companies namespace: discovery by geography over OpenStreetMap's
 * Overpass service. No company entity is stored.
 */
export interface NearbyCompaniesContract {
  /**
   * Find named organisations around a centre point (`nearby_companies_search`
   * in `apps/desktop/src-tauri/src/commands/nearby_companies.rs`), nearest
   * first, at most 200. Sends the rounded coordinates and radius to Overpass.
   * When Overpass is busy, times out or is unreachable, falls back to the
   * Photon geocoder (`photon.komoot.io`) and sets `limited`: those results
   * carry no website, email or phone and are capped at 50. Rejects with
   * `RateLimited` ("OpenStreetMap service is busy…") only when the fallback
   * fails too.
   */
  search(req: NearbyCompaniesSearchRequest): Promise<NearbyCompaniesSearchResult>;
}

export const NEARBY_COMPANIES_CHANNELS = {
  search: 'nearby_companies:search',
} as const;
