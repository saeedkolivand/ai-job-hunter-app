import { useQuery } from '@tanstack/react-query';

import type { NearbyCompaniesSearchRequest } from '@ajh/shared';

import { useAppClient } from '@/providers/AppClientProvider';

import { keys } from '../query-client';

/**
 * Nearby-companies search (OpenStreetMap / Overpass, Photon fallback). `data` is
 * `{ companies, limited }`; `limited` means the reduced Photon fallback served it. Pass `null` until the user
 * submits: the query is disabled then, so typing never hits the network.
 *
 * `staleTime: Infinity` + `retry: false` keep to Overpass fair use: one query
 * per explicit submit, no auto-refetch, no retry on a 429 "busy". `gcTime` keeps results across a trip to another route.
 */
export const useNearbyCompanies = (req: NearbyCompaniesSearchRequest | null) => {
  const api = useAppClient();
  return useQuery({
    queryKey: keys.nearbyCompanies.search(
      req?.lat ?? 0,
      req?.lon ?? 0,
      req?.radiusKm ?? 0,
      req?.category ?? ''
    ),
    queryFn: () => {
      if (!req) throw new Error('nearby search requested without a request');
      return api.nearbyCompanies.search(req);
    },
    enabled: req !== null,
    staleTime: Infinity,
    // Results survive a round trip to /jobs; staleTime: Infinity already prevents a refetch while cached.
    gcTime: 30 * 60_000,
    retry: false,
  });
};
