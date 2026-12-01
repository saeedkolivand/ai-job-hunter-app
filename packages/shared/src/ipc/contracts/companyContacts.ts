/** One contact candidate found by a lookup. */
export interface LookupContact {
  /** `person` carries a name/role; `inbox` is a generic address (info@, hr@). */
  kind: 'person' | 'inbox';
  name?: string | null;
  role?: string | null;
  email?: string | null;
  /** Where it was found: the company's own site, or the optional Hunter.io lookup. */
  source: 'website' | 'hunter';
  /** The page (or API) the contact came from. */
  sourceUrl: string;
  /** Hunter's 0-100 confidence, when the source provides one. */
  confidence?: number | null;
}

/** Result of {@link CompanyContactsContract.lookup}. */
export interface LookupResult {
  contacts: LookupContact[];
  /** Pages of the company's site that were fetched. */
  pagesVisited: string[];
  /** Non-fatal problems (a page that failed, Hunter unavailable, …). */
  warnings: string[];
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

/** A saved company contact. */
export interface SavedCompanyContact {
  id: number;
  companyId: number;
  name: string;
  role: string;
  email: string;
  source: 'website' | 'hunter' | 'manual';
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
   */
  lookup(website: string, companyName: string): Promise<LookupResult>;

  /**
   * Save a contact under its company, creating the company on first use
   * (`company_contacts_save`). Returns the stored contact with its new id.
   */
  save(company: CompanyInput, contact: ContactInput): Promise<SavedCompanyContact>;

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
  list: 'company_contacts:list',
  deleteContact: 'company_contacts:deleteContact',
  deleteCompany: 'company_contacts:deleteCompany',
  updateNotes: 'company_contacts:updateNotes',
} as const;
