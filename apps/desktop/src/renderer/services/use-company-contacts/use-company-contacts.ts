import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { CompanyInput, ContactInput } from '@ajh/shared';

import { useAppClient } from '@/providers/AppClientProvider';

import { keys } from '../query-client';

/** Every saved company with its contacts. */
export const useSavedCompanies = () => {
  const api = useAppClient();
  return useQuery({
    queryKey: keys.companyContacts.list,
    queryFn: () => api.companyContacts.list(),
  });
};

/** Save a contact (and its company). Invalidates the saved list on success. */
export const useSaveCompanyContact = () => {
  const api = useAppClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { company: CompanyInput; contact: ContactInput }) =>
      api.companyContacts.save(v.company, v.contact),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.companyContacts.list }),
  });
};

/** Delete one saved contact. */
export const useDeleteCompanyContact = () => {
  const api = useAppClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.companyContacts.deleteContact(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.companyContacts.list }),
  });
};

/** Delete a saved company and its contacts. */
export const useDeleteSavedCompany = () => {
  const api = useAppClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.companyContacts.deleteCompany(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.companyContacts.list }),
  });
};

/** Update a saved contact's notes. */
export const useUpdateContactNotes = () => {
  const api = useAppClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { contactId: number; notes: string }) =>
      api.companyContacts.updateNotes(v.contactId, v.notes),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.companyContacts.list }),
  });
};
