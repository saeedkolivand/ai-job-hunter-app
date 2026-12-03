import { vi } from 'vitest';
import { render } from '@testing-library/react';

import type { NearbyCompany, SavedCompany } from '@ajh/shared';
import { NotificationProvider } from '@ajh/ui';

import type { AppClient } from '@/lib/app-client';
import { createMockClient, withProviders } from '@/test-support';

import { CompaniesPage } from './CompaniesPage';

export const BERLIN = { display: 'Berlin, Germany', lat: 52.52, lon: 13.4 };

const OSM = 'https://www.openstreetmap.org/node/1';
const base = { category: 'office=it', lat: 52.5, lon: 13.4, osmUrl: OSM };

/** Deliberately NOT name-sorted: the list must keep the backend's distance order. */
export const COMPANIES: NearbyCompany[] = [
  {
    ...base,
    name: 'Zeta Systems',
    distanceKm: 0.8,
    address: '1 Main St',
    website: 'https://zeta.example/',
    email: 'jobs@zeta.example',
    phone: '+49 30 1234567',
  },
  { ...base, name: 'Alpha GmbH', lat: 52.51, distanceKm: 2.4, website: 'javascript:alert(1)' },
  { ...base, name: 'Mid Corp', lat: 52.53, distanceKm: 3.1 },
];

export const SAVED: SavedCompany[] = [
  {
    company: {
      id: 7,
      name: 'Zeta Systems',
      website: 'https://zeta.example/',
      address: '1 Main St',
      lat: 52.5,
      lon: 13.4,
      category: 'office=it',
      osmUrl: OSM,
      createdAt: 1,
    },
    contacts: [
      {
        id: 11,
        companyId: 7,
        name: '',
        role: '',
        email: 'jobs@zeta.example',
        source: 'osm',
        sourceUrl: OSM,
        notes: 'old note',
        createdAt: 1,
      },
    ],
  },
];

type Overrides = Record<string, (...args: never[]) => unknown>;

/** Page under a mock AppClient; `overrides` keyed `namespace.method`. */
export function renderPage(
  overrides: Overrides = {},
  queryClient?: Parameters<typeof withProviders>[1]
): { client: AppClient; unmount: () => void } {
  const client = createMockClient({
    'geocode.suggest': vi.fn().mockResolvedValue([BERLIN]),
    'companyContacts.list': vi.fn().mockResolvedValue([]),
    ...overrides,
  });
  const { unmount } = render(
    <NotificationProvider>
      <CompaniesPage />
    </NotificationProvider>,
    { wrapper: withProviders(client, queryClient) }
  );
  return { client, unmount };
}
