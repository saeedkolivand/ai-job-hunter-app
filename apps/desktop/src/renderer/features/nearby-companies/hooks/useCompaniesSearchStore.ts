import { create } from 'zustand';

import {
  type CompaniesTab,
  INITIAL_DRAFT,
  type SearchDraft,
  type SubmittedSearch,
} from '../constants';

/**
 * `/companies` tab, form draft and submitted search (AGENTS.md rule 16). Memory-only
 * and module-level, so it survives leaving the route (e.g. "Search jobs" → back);
 * a restart starts fresh. Feature-local: `store/` may not import feature types.
 */
interface CompaniesSearchState {
  tab: CompaniesTab;
  draft: SearchDraft;
  submitted: SubmittedSearch | null;
  setTab: (tab: CompaniesTab) => void;
  patchDraft: (patch: Partial<SearchDraft>) => void;
  setSubmitted: (submitted: SubmittedSearch | null) => void;
}

export const COMPANIES_SEARCH_INITIAL = {
  tab: 'search' as CompaniesTab,
  draft: INITIAL_DRAFT,
  submitted: null as SubmittedSearch | null,
};

export const useCompaniesSearchStore = create<CompaniesSearchState>((set) => ({
  ...COMPANIES_SEARCH_INITIAL,
  setTab: (tab) => set({ tab }),
  patchDraft: (patch) => set((s) => ({ draft: { ...s.draft, ...patch } })),
  setSubmitted: (submitted) => set({ submitted }),
}));
