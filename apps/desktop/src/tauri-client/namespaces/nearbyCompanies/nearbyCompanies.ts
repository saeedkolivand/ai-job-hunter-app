import { invoke } from '@tauri-apps/api/core';

import type { NearbyCompaniesContract, NearbyCompany } from '@ajh/shared';

export const nearbyCompanies: NearbyCompaniesContract = {
  search: ({ lat, lon, radiusKm, category }) =>
    invoke<NearbyCompany[]>('nearby_companies_search', { lat, lon, radiusKm, category }),
};
