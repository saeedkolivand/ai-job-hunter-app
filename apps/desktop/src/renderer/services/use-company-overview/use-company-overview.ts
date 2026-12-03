import { useQuery } from '@tanstack/react-query';

import { useAppClient } from '@/providers/AppClientProvider';

import { keys } from '../query-client';

/** Everything the app knows about the company called `name`, joined by the backend. */
export const useCompanyOverview = (name: string, enabled = true) => {
  const api = useAppClient();
  return useQuery({
    enabled: enabled && name.trim().length > 0,
    queryKey: keys.companyOverview.detail(name),
    queryFn: () => api.companyOverview.get(name),
  });
};

/**
 * Candidate websites for a company without one. `enabled` is the caller's "no website yet" check.
 * `staleTime: Infinity` + `retry: false`: it may send one Wikidata request, so it never re-runs on
 * its own.
 */
export const useWebsiteSuggestions = (name: string, enabled: boolean) => {
  const api = useAppClient();
  return useQuery({
    enabled: enabled && name.trim().length > 0,
    queryKey: keys.companyOverview.suggest(name),
    queryFn: () => api.companyOverview.suggestWebsite(name),
    staleTime: Infinity,
    retry: false,
  });
};
