import {
  type QueryClient,
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { useAppClient } from '@/providers/AppClientProvider';

import { keys } from '../query-client';

/**
 * The cached research of a saved company (`null` = never run). `staleTime: Infinity`: a run
 * crawls third-party sites and spends AI calls, so it only changes through the run mutation.
 */
export const useCompanyResearch = (companyId: number, enabled = true) => {
  const api = useAppClient();
  return useQuery({
    enabled,
    queryKey: keys.companyResearch.detail(companyId),
    queryFn: () => api.companyResearch.get(companyId),
    staleTime: Infinity,
  });
};

/**
 * Run (or refresh) the research of one company. The result is written to the research query in
 * the hook-level `onSuccess`, which still runs after the page unmounts. In-flight state is
 * readable from anywhere through {@link useCompanyResearchRunning}.
 */
export const companyResearchRunOptions = (
  api: ReturnType<typeof useAppClient>,
  qc: QueryClient,
  companyId: number
) => ({
  mutationKey: keys.companyResearch.run(companyId),
  mutationFn: (resumeId?: string) => api.companyResearch.run(companyId, resumeId),
  onSuccess: (research: Awaited<ReturnType<typeof api.companyResearch.run>>) =>
    qc.setQueryData(keys.companyResearch.detail(companyId), research),
});

export const useRunCompanyResearch = (companyId: number) => {
  const api = useAppClient();
  const qc = useQueryClient();
  return useMutation(companyResearchRunOptions(api, qc, companyId));
};

/** Whether a research run for this company is in flight (survives navigation). */
export const useCompanyResearchRunning = (companyId: number) =>
  useIsMutating({ mutationKey: keys.companyResearch.run(companyId) }) > 0;

/**
 * The cached brief translated into `language` by the active AI provider. Cached in memory per
 * company, brief version (`aiFetchedAt`) and language; `enabled` is flipped by the "Translate"
 * click. `staleTime: Infinity` + `retry: false`: a translation costs an AI call.
 */
export const useTranslatedBrief = (
  companyId: number,
  aiFetchedAt: number,
  language: string,
  enabled: boolean
) => {
  const api = useAppClient();
  return useQuery({
    enabled,
    queryKey: keys.companyResearch.translatedBrief(companyId, aiFetchedAt, language),
    queryFn: () => api.companyResearch.translateBrief(companyId, language),
    staleTime: Infinity,
    retry: false,
  });
};
