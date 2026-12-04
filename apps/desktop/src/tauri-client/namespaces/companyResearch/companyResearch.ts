import { invoke } from '@tauri-apps/api/core';

import type { CompanyResearch, CompanyResearchContract, ResearchBrief } from '@ajh/shared';

export const companyResearch: CompanyResearchContract = {
  run: (companyId, resumeId?: string) =>
    invoke<CompanyResearch>('company_research_run', { companyId, resumeId }),
  get: (companyId) => invoke<CompanyResearch | null>('company_research_get', { companyId }),
  translateBrief: (companyId, language) =>
    invoke<ResearchBrief>('company_research_translate_brief', { companyId, language }),
};
