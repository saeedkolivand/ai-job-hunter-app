import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { CompanyInput, ContactInput, LookupPlace } from '@ajh/shared';

import { useAppClient } from '@/providers/AppClientProvider';

import { keys } from '../query-client';
import { companyResearchRunOptions } from '../use-company-research/use-company-research';

/**
 * On-demand contact lookup for one company website. Keyed by website, company name and place so the
 * result survives navigation (the register sources depend on all three); `enabled` is flipped by the "Find contacts" click.
 * `staleTime: Infinity` + `retry: false`: a lookup crawls a third-party site and
 * may spend a Hunter credit, so it never re-runs on its own.
 */
export const useCompanyContactsLookup = (
  website: string,
  companyName: string,
  enabled: boolean,
  place?: LookupPlace
) => {
  const api = useAppClient();
  return useQuery({
    queryKey: keys.companyContacts.lookup(website, companyName, place),
    queryFn: () => api.companyContacts.lookup(website, companyName, place),
    enabled: enabled && website.length > 0,
    staleTime: Infinity,
    retry: false,
  });
};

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

/**
 * Create the saved company for a CONFIRMED website (no contact) and resolve to its id; an existing
 * company with the same name or domain is reused. Refreshes the saved list and the overview.
 * `onResearchError` fires when the research it starts fails, even after the page is left (the
 * callback is captured here, not tied to a mounted component).
 */
export const useCreateSavedCompany = (onResearchError?: () => void) => {
  const api = useAppClient();
  const qc = useQueryClient();
  return useMutation({
    // Research starts here, not in a component: it must begin even if the page was left meanwhile.
    // It runs through the mutation cache under the run key, so the company page shows its progress.
    mutationFn: async (v: { name: string; website: string }) => {
      const id = await api.companyContacts.createCompany(v.name, v.website);
      void qc
        .getMutationCache()
        .build(qc, companyResearchRunOptions(api, qc, id))
        .execute(undefined)
        .catch(() => onResearchError?.());
      return id;
    },
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: keys.companyContacts.list }),
        qc.invalidateQueries({ queryKey: keys.companyOverview.all }),
      ]),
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
