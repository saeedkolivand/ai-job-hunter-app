import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type {
  DocumentImportRequest,
  ResumeExtractTextRequest,
  TemplateRecommendation,
  TemplateRecommendSignals,
} from '@ajh/shared';

import { useAppClient } from '@/providers/AppClientProvider';

import { keys } from '../query-client';

export const useDocuments = () => {
  const api = useAppClient();
  return useQuery({ queryKey: keys.documents.all, queryFn: () => api.documents.list() });
};

export const useDocumentText = (id: string | null | undefined) => {
  const api = useAppClient();
  return useQuery({
    queryKey: keys.documents.text(id ?? ''),
    queryFn: () => api.documents.getText(id ?? ''),
    enabled: !!id,
  });
};

/** Documents changed: the list AND the embedding status (the dashboard's "has a résumé" reads its `documents.total`). */
const invalidateDocuments = (qc: QueryClient) =>
  Promise.all([
    qc.invalidateQueries({ queryKey: keys.documents.all }),
    qc.invalidateQueries({ queryKey: keys.ai.embeddingStatus }),
  ]);

export const useImportDocument = () => {
  const api = useAppClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (req: DocumentImportRequest) => api.documents.import(req),
    onSuccess: () => invalidateDocuments(qc),
  });
};

export const useRemoveDocument = () => {
  const api = useAppClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.documents.remove(id),
    // A removed résumé also leaves the base set: drop the best fits / picks derived from it.
    onSuccess: () =>
      Promise.all([invalidateDocuments(qc), qc.invalidateQueries({ queryKey: ['match'] })]),
  });
};

export const useSetDefaultDocument = () => {
  const api = useAppClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.documents.setDefault(id),
    // The default is the base set when none is marked, so every best fit may change.
    onSuccess: () => invalidateBaseSet(qc),
  });
};

/** The base set changed (or a résumé was renamed): the list, and every best fit / pick derived from it. */
const invalidateBaseSet = (qc: QueryClient) =>
  Promise.all([
    qc.invalidateQueries({ queryKey: keys.documents.all }),
    qc.invalidateQueries({ queryKey: ['match'] }),
  ]);

/** Mark or unmark a document as a base résumé (unmarking also drops its sticky picks). */
export const useSetDocumentBase = () => {
  const api = useAppClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isBase }: { id: string; isBase: boolean }) =>
      api.documents.setBase(id, isBase),
    onSuccess: () => invalidateBaseSet(qc),
  });
};

/** Rename a document — the title names the role. */
export const useSetDocumentTitle = () => {
  const api = useAppClient();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) => api.documents.setTitle(id, title),
    onSuccess: () => invalidateBaseSet(qc),
  });
};

export const useExtractText = () => {
  const api = useAppClient();
  return useMutation({
    mutationFn: (req: ResumeExtractTextRequest) => api.resume.extractText(req),
  });
};

export const useRecommendTemplate = () => {
  const api = useAppClient();
  return useMutation<TemplateRecommendation, Error, TemplateRecommendSignals>({
    mutationFn: (req: TemplateRecommendSignals) => api.documents.recommendTemplate(req),
  });
};
