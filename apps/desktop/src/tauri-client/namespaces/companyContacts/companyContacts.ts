import { invoke } from '@tauri-apps/api/core';

import type {
  CompanyContactsContract,
  LookupResult,
  SavedCompany,
  SavedCompanyContact,
} from '@ajh/shared';

export const companyContacts: CompanyContactsContract = {
  // Inline optional type: the agent-catalogue generator reads each key's optionality off it.
  lookup: (
    website,
    companyName,
    { countryCode, postcode, city }: { countryCode?: string; postcode?: string; city?: string } = {}
  ) =>
    invoke<LookupResult>('company_contacts_lookup', {
      website,
      companyName,
      countryCode,
      postcode,
      city,
    }),
  save: (company, contact) =>
    invoke<SavedCompanyContact>('company_contacts_save', { company, contact }),
  createCompany: (name, website) =>
    invoke<number>('company_contacts_create_company', { name, website }),
  list: () => invoke<SavedCompany[]>('company_contacts_list'),
  deleteContact: (id) => invoke<void>('company_contacts_delete_contact', { id }),
  deleteCompany: (id) => invoke<void>('company_contacts_delete_company', { id }),
  updateNotes: (contactId, notes) =>
    invoke<void>('company_contacts_update_notes', { contactId, notes }),
};
