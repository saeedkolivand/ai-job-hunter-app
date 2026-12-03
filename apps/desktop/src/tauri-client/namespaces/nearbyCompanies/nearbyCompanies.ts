import { invoke } from '@tauri-apps/api/core';

import type { NearbyCompaniesContract, NearbyCompaniesSearchResult } from '@ajh/shared';

export const nearbyCompanies: NearbyCompaniesContract = {
  search: ({ lat, lon, radiusKm, category }) =>
    invoke<NearbyCompaniesSearchResult>('nearby_companies_search', {
      lat,
      lon,
      radiusKm,
      category,
    }),
};
