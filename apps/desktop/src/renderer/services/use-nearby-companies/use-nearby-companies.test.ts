import { describe, expect, it, vi } from 'vitest';
import { waitFor } from '@testing-library/react';

import type { NearbyCompaniesSearchRequest } from '@ajh/shared';

import { createMockClient, renderHookWithClient } from '@/test-support';

import { useNearbyCompanies } from './use-nearby-companies';

const REQ: NearbyCompaniesSearchRequest = {
  lat: 52.5,
  lon: 13.4,
  radiusKm: 10,
  category: 'software',
};

describe('useNearbyCompanies', () => {
  it('stays idle (no IPC) while the request is null', async () => {
    const search = vi.fn().mockResolvedValue({ companies: [], limited: false });
    const { result } = renderHookWithClient(() => useNearbyCompanies(null), {
      client: createMockClient({ 'nearbyCompanies.search': search }),
    });
    await new Promise((r) => setTimeout(r, 20));
    expect(search).not.toHaveBeenCalled();
    expect(result.current.fetchStatus).toBe('idle');
    expect(result.current.status).toBe('pending'); // never ran, so no error either
  });

  it('searches with the exact request once it is set', async () => {
    const search = vi.fn().mockResolvedValue({ companies: [{ name: 'Acme' }], limited: true });
    const { result, rerender } = renderHookWithClient(
      ({ req }: { req: NearbyCompaniesSearchRequest | null }) => useNearbyCompanies(req),
      {
        client: createMockClient({ 'nearbyCompanies.search': search }),
        initialProps: { req: null as NearbyCompaniesSearchRequest | null },
      }
    );
    rerender({ req: REQ });
    await waitFor(() =>
      expect(result.current.data).toEqual({ companies: [{ name: 'Acme' }], limited: true })
    );
    expect(search).toHaveBeenCalledTimes(1);
    expect(search).toHaveBeenCalledWith(REQ);
  });

  it('does not retry a failed search (Overpass fair use)', async () => {
    const search = vi.fn().mockRejectedValue('Overpass is busy');
    const { result } = renderHookWithClient(() => useNearbyCompanies(REQ), {
      client: createMockClient({ 'nearbyCompanies.search': search }),
    });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(search).toHaveBeenCalledTimes(1);
  });
});
