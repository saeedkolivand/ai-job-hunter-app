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
 * Company-contacts namespace: the local store of contacts the user chose to save
 * (separate from referrals).
 */
export interface CompanyContactsContract {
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
  save: 'company_contacts:save',
  list: 'company_contacts:list',
  deleteContact: 'company_contacts:deleteContact',
  deleteCompany: 'company_contacts:deleteCompany',
  updateNotes: 'company_contacts:updateNotes',
} as const;
