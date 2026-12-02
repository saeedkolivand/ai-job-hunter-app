import { invoke } from '@tauri-apps/api/core';

import type { CompanyContactsContract, SavedCompany, SavedCompanyContact } from '@ajh/shared';

export const companyContacts: CompanyContactsContract = {
  save: (company, contact) =>
    invoke<SavedCompanyContact>('company_contacts_save', { company, contact }),
  list: () => invoke<SavedCompany[]>('company_contacts_list'),
  deleteContact: (id) => invoke<void>('company_contacts_delete_contact', { id }),
  deleteCompany: (id) => invoke<void>('company_contacts_delete_company', { id }),
  updateNotes: (contactId, notes) =>
    invoke<void>('company_contacts_update_notes', { contactId, notes }),
};
