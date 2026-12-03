import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';

import type { NearbyCompany } from '@ajh/shared';

import CompaniesMap from './CompaniesMap';

const companies = [
  { name: 'Acme', category: 'office=it', lat: 50.94, lon: 6.95, osmUrl: 'x', distanceKm: 0.8 },
  { name: 'Beta', category: 'office=it', lat: 50.93, lon: 6.98, osmUrl: 'y', distanceKm: 1.5 },
] as NearbyCompany[];

// Real Leaflet, not a mock: the page tests mock this component, which hid a crash
// (circle.getBounds() before the map had a view) that broke the map entirely (#1620).
describe('CompaniesMap (real Leaflet)', () => {
  it('mounts with the centre, radius and one pin per company without throwing', () => {
    const { container } = render(
      <CompaniesMap
        center={{ lat: 50.9375, lon: 6.9603 }}
        radiusKm={10}
        companies={companies}
        selectedIndex={null}
        onSelect={vi.fn()}
        ariaLabel="map"
        centerLabel="centre"
        distanceLabel={(c) => `${c.distanceKm} km`}
        pinLabel={(c, i) => `${i + 1}. ${c.name}`}
      />
    );
    expect(container.querySelector('.leaflet-container')).not.toBeNull();
    expect(container.querySelectorAll('.companies-map-pin')).toHaveLength(2);
  });
});
