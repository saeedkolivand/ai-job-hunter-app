import { invoke } from '@tauri-apps/api/core';

import type { CompanyOverview, CompanyOverviewContract, WebsiteSuggestions } from '@ajh/shared';

export const companyOverview: CompanyOverviewContract = {
  get: (name) => invoke<CompanyOverview>('company_overview', { name }),
  suggestWebsite: (name) => invoke<WebsiteSuggestions>('company_website_suggest', { name }),
};
