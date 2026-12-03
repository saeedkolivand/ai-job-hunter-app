/** One contact candidate found by a lookup. */
export interface LookupContact {
  /** `person` carries a name/role; `inbox` is a generic address (info@, hr@). */
  kind: 'person' | 'inbox';
  name?: string | null;
  role?: string | null;
  email?: string | null;
  /**
   * Where it was found: the company's own site, the optional Hunter.io lookup,
   * a public company register (FR, NO, or UK with the user's Companies House
   * key) or Wikidata. Register and Wikidata rows are named people without an email.
   */
  source: 'website' | 'hunter' | 'registry' | 'wikidata';
  /** The page (or API) the contact came from. */
  sourceUrl: string;
  /** Hunter's 0-100 confidence, when the source provides one. */
  confidence?: number | null;
  /** Hunter's `verification.status` as given (`valid`, `accept_all`, `unknown`, …); only Hunter rows carry it. */
  verification?: string | null;
}

/** Where the company is, for the register sources of {@link CompanyContactsContract.lookup}. All optional; invalid parts are ignored. */
export interface LookupPlace {
  /** ISO 3166-1 alpha-2, e.g. `FR`. */
  countryCode?: string;
  postcode?: string;
  city?: string;
}

/**
 * Stable code of one non-fatal lookup problem (the renderer owns the wording).
 * - `timeBudget`: the website crawl ran out of time; `detail` = pages checked.
 * - `portNotAllowed`: a page link used a non-web port and was skipped; `source` = page.
 * - `robotsDisallowed`: the site's robots.txt forbids reading a page, so it was skipped; `source` = page.
 * - `robotsUnreadable`: robots.txt could not be read, so a page was not visited; `source` = page.
 * - `pageFailed`: a page could not be fetched; `source` = page, `detail` = reason (e.g. `HTTP 404`).
 * - `extractionFailed`: reading contacts out of the fetched pages failed.
 * - `invalidWebsite`: the website address is not a valid URL.
 * - `sourceTimedOut`: a register, Wikidata or Hunter took too long and was skipped; `source` = which.
 * - `sourceFailed`: a register, Wikidata or Hunter request failed; `source` = which, `detail` = HTTP status or reason.
 * - `keyInvalid`: the saved API key was rejected (Hunter, Companies House); `source` = which.
 * - `rateLimited`: the service's rate limit or quota is used up (Hunter, Companies House); `source` = which.
 * - `accessRefused`: Hunter refused the request (e.g. a blocked free-plan account); `source` = Hunter.
 * - `ambiguousMatch`: no single register or Wikidata entry matched the company with confidence, so none was used; `source` = which.
 * - `officersIncomplete`: Companies House returned more officers than one page holds and none was active, so the list may be incomplete; `source` = Companies House.
 * - `namesNoProvider`: finding names needs an AI provider and none is usable, so only emails were found.
 * - `namesTimedOut`: the AI name step ran out of time, so only emails were found.
 * - `namesFailed`: the AI name step failed; `detail` = sanitized reason.
 */
export type LookupWarningCode =
  | 'timeBudget'
  | 'portNotAllowed'
  | 'robotsDisallowed'
  | 'robotsUnreadable'
  | 'pageFailed'
  | 'extractionFailed'
  | 'invalidWebsite'
  | 'sourceTimedOut'
  | 'sourceFailed'
  | 'keyInvalid'
  | 'rateLimited'
  | 'accessRefused'
  | 'ambiguousMatch'
  | 'officersIncomplete'
  | 'namesNoProvider'
  | 'namesTimedOut'
  | 'namesFailed';

/** A non-fatal lookup problem. `source` and `detail` are untranslated diagnostics shown as-is. */
export interface LookupWarning {
  code: LookupWarningCode;
  /** What it is about: a register / service name or a page (`host/path`). */
  source?: string;
  /** Short diagnostic: HTTP status, count or sanitized reason. */
  detail?: string;
}

/** Result of {@link CompanyContactsContract.lookup}. */
export interface LookupResult {
  contacts: LookupContact[];
  /** Pages of the company's site that were fetched. */
  pagesVisited: string[];
  /** Non-fatal problems (a page that failed, Hunter unavailable, …). */
  warnings: LookupWarning[];
}

/** A company the user saved contacts under. On input only `name` is required; empty string = absent. */
export interface CompanyRecord {
  id: number;
  name: string;
  website: string;
  address: string;
  lat: number | null;
  lon: number | null;
  /** Matched OpenStreetMap tag (`key=value`) or empty. */
  category: string;
  osmUrl: string;
  createdAt: number;
}

/** A saved company contact. `source` is where the address came from (`osm` = the company's OpenStreetMap tags). */
export interface SavedCompanyContact {
  id: number;
  companyId: number;
  name: string;
  role: string;
  email: string;
  source: 'website' | 'hunter' | 'manual' | 'osm' | 'registry' | 'wikidata';
  sourceUrl: string;
  notes: string;
  createdAt: number;
}

/** Company payload for save: only `name` is required. */
export type CompanyInput = { name: string } & Partial<Omit<CompanyRecord, 'name'>>;

/** Contact payload for save: only `source` is required. */
export type ContactInput = Pick<SavedCompanyContact, 'source'> &
  Partial<Omit<SavedCompanyContact, 'source'>>;

/** A saved company with its contacts. */
export interface SavedCompany {
  company: CompanyRecord;
  contacts: SavedCompanyContact[];
}

/**
 * Company-contacts namespace: on-demand contact lookup for one company and the
 * local store of contacts the user chose to save (separate from referrals).
 */
export interface CompanyContactsContract {
  /**
   * Crawl the company's own website (a few same-host contact/imprint/team
   * pages) and, when a Hunter.io key is set, query Hunter for its domain
   * (`company_contacts_lookup` in
   * `apps/desktop/src-tauri/src/commands/company_contacts_lookup.rs`). Only
   * `http(s)` websites are accepted. Never guesses addresses.
   *
   * With `place`, public company registers (France, Norway, and the UK when a
   * Companies House key is saved) are also queried: an entry is used only when
   * its normalised name equals `companyName` and its postcode or city matches.
   * Wikidata is always consulted by the website's registrable domain.
   */
  lookup(website: string, companyName: string, place?: LookupPlace): Promise<LookupResult>;

  /**
   * Save a contact under its company, creating the company on first use
   * (`company_contacts_save`). Returns the stored contact with its new id.
   */
  save(company: CompanyInput, contact: ContactInput): Promise<SavedCompanyContact>;

  /**
   * The saved company for `name` and a CONFIRMED `website`, created without a
   * contact when none exists (`company_contacts_create_company`). A company
   * already saved under the same normalized name or the same registrable
   * website domain is reused (it receives the website if it had none), so a
   * repeat call returns the same id. Rejects a missing or non-`http(s)` website.
   */
  createCompany(name: string, website: string): Promise<number>;

  /** Every saved company with its contacts (`company_contacts_list`). */
  list(): Promise<SavedCompany[]>;

  /** Delete one saved contact (`company_contacts_delete_contact`). */
  deleteContact(id: number): Promise<void>;

  /** Delete a saved company and, by cascade, all its contacts (`company_contacts_delete_company`). */
  deleteCompany(id: number): Promise<void>;

  /** Replace the free-text notes of one saved contact (`company_contacts_update_notes`). */
  updateNotes(contactId: number, notes: string): Promise<void>;
}

export const COMPANY_CONTACTS_CHANNELS = {
  lookup: 'company_contacts:lookup',
  save: 'company_contacts:save',
  createCompany: 'company_contacts:createCompany',
  list: 'company_contacts:list',
  deleteContact: 'company_contacts:deleteContact',
  deleteCompany: 'company_contacts:deleteCompany',
  updateNotes: 'company_contacts:updateNotes',
} as const;
