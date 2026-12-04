import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';

import type { NearbyCompany } from '@ajh/shared';

import { buildCategories } from '../map/categories';
import CompaniesMap from './CompaniesMap';

const companies = [
  { name: 'Acme', category: 'office=it', lat: 50.94, lon: 6.95, osmUrl: 'x', distanceKm: 0.8 },
  { name: 'Beta', category: 'office=company', lat: 50.93, lon: 6.98, osmUrl: 'y', distanceKm: 1.5 },
] as NearbyCompany[];

const NONE = { index: null, from: 'list' } as const;

// Real Leaflet, not a mock: the page tests mock this component, which hid a crash
// (circle.getBounds() before the map had a view) that broke the map entirely (#1620).
describe('CompaniesMap (real Leaflet)', () => {
  it('mounts with the centre, radius, spotlight, controls and legend without throwing', () => {
    const onBounds = vi.fn();
    const { container, getByRole } = render(
      <CompaniesMap
        center={{ lat: 50.9375, lon: 6.9603 }}
        radiusKm={10}
        companies={companies}
        categories={buildCategories(companies)}
        hiddenKeys={new Set()}
        hovered={NONE}
        selected={NONE}
        onSelect={vi.fn()}
        onHover={vi.fn()}
        onBounds={onBounds}
        visibleCount={2}
        inViewOnly={false}
        onSearchArea={vi.fn()}
        onToggleCategory={vi.fn()}
        onOpenExternal={vi.fn()}
        onSearchJobs={vi.fn()}
        onOpenCompany={vi.fn()}
        ariaLabel="map"
        centerLabel="centre"
        distanceLabel={(c) => `${c.distanceKm} km`}
        pinLabel={(c, i) => `${i + 1}. ${c.name}`}
      />
    );
    expect(container.querySelector('.leaflet-container')).not.toBeNull();
    // Radius ring + dimmed outside area are both drawn.
    expect(container.querySelector('path.companies-map-radius')).not.toBeNull();
    expect(container.querySelector('path.cm-spotlight')).not.toBeNull();
    // One legend toggle per category, each reachable by role.
    expect(container.querySelectorAll('.cm-legend-row')).toHaveLength(2);
    expect(getByRole('region', { name: 'map' })).toBeTruthy();
    expect(onBounds).toHaveBeenCalled();
  });
});
