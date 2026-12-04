import type L from 'leaflet';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

import type { NearbyCompany } from '@ajh/shared';

import { buildCategories } from '../map/categories';
import { popupContent } from '../map/pins';
import type { MapPick } from '../map/useMapLayers';
import CompaniesMap from './CompaniesMap';

const companies = [
  {
    name: 'Acme',
    category: 'office=it',
    lat: 50.94,
    lon: 6.95,
    osmUrl: 'https://www.openstreetmap.org/node/1',
    distanceKm: 0.8,
  },
  {
    name: 'Beta',
    category: 'office=company',
    lat: 50.93,
    lon: 6.98,
    osmUrl: 'https://www.openstreetmap.org/node/2',
    distanceKm: 1.5,
  },
] as NearbyCompany[];
const NONE: MapPick = { index: null, from: 'list' };
const categories = buildCategories(companies);

type Over = Partial<React.ComponentProps<typeof CompaniesMap>>;
const ui = (over: Over = {}) => (
  <CompaniesMap
    center={{ lat: 50.9375, lon: 6.9603 }}
    radiusKm={10}
    companies={companies}
    categories={categories}
    hiddenKeys={new Set()}
    hovered={NONE}
    selected={NONE}
    onSelect={vi.fn()}
    onHover={vi.fn()}
    onBounds={vi.fn()}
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
    {...over}
  />
);

// jsdom has no canvas 2D context, which the real heat layer draws on; keep the layer lifecycle
// (add/remove on the map) and drop only the drawing.
const heatCalls = vi.hoisted(() => [] as unknown[][]);
vi.mock('leaflet.heat', async () => {
  const L = (await import('leaflet')).default;
  class HeatLayer extends L.Layer {
    el?: HTMLElement;
    override onAdd(map: L.Map) {
      this.el = L.DomUtil.create('div', 'leaflet-heatmap-layer');
      map.getPane('overlayPane')?.appendChild(this.el);
      return this;
    }
    override onRemove() {
      this.el?.remove();
      return this;
    }
    setLatLngs(points: unknown[]) {
      heatCalls.push(points);
      return this;
    }
  }
  return { HeatLayer };
});

// jsdom lays nothing out, so Leaflet sees a 0x0 map and clusters never render markers.
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, value: 900 });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, value: 600 });
});

const pin = (c: HTMLElement, label: string) =>
  c.querySelector<HTMLElement>(`.companies-map-pin[aria-label="${label}"]`);

describe('CompaniesMap sync (real Leaflet)', () => {
  it('puts hover (.hl) and selection (.sel) on the matching pin and removes them again', () => {
    const { container, rerender } = render(
      ui({ hovered: { index: 0, from: 'list' }, selected: { index: 1, from: 'map' } })
    );
    expect(pin(container, '1. Acme')?.classList.contains('hl')).toBe(true);
    expect(pin(container, '1. Acme')?.classList.contains('sel')).toBe(false);
    expect(pin(container, '2. Beta')?.classList.contains('sel')).toBe(true);
    rerender(ui());
    expect(
      container.querySelectorAll('.companies-map-pin.hl, .companies-map-pin.sel')
    ).toHaveLength(0);
  });

  it('shows a pin only for categories that are not switched off', () => {
    const { container, rerender } = render(ui());
    expect(container.querySelectorAll('.companies-map-pin')).toHaveLength(2);
    rerender(ui({ hiddenKeys: new Set(['office=company']) }));
    expect(container.querySelectorAll('.companies-map-pin')).toHaveLength(1);
    expect(pin(container, '1. Acme')).not.toBeNull();
    rerender(ui({ hiddenKeys: new Set(['office=company', 'office=it']) }));
    expect(container.querySelectorAll('.companies-map-pin')).toHaveLength(0);
  });

  it('heatmap on replaces the pins; off brings them back', () => {
    const { container, getByRole } = render(ui());
    const toggle = getByRole('button', { pressed: false, name: /heatmap/i });
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(container.querySelectorAll('.companies-map-pin')).toHaveLength(0);
    expect(container.querySelector('.leaflet-heatmap-layer')).not.toBeNull();
    fireEvent.click(toggle);
    expect(container.querySelectorAll('.companies-map-pin')).toHaveLength(2);
    expect(container.querySelector('.leaflet-heatmap-layer')).toBeNull();
  });

  it('keeps hidden categories out of the heat data', () => {
    heatCalls.length = 0;
    render(ui({ hiddenKeys: new Set(['office=company']) }));
    const last = heatCalls.at(-1) as { lat: number }[];
    expect(last).toHaveLength(1);
    expect(last[0]?.lat).toBeCloseTo(50.94);
  });

  it('a list-originated selection opens that pin popup, also while the heatmap is on', () => {
    const { container, rerender } = render(ui());
    rerender(ui({ selected: { index: 1, from: 'list' } }));
    expect(container.querySelector('.leaflet-popup')?.textContent).toContain('2. Beta');
    // Heat on: the cluster group is off the map, so the map flies instead of zooming a cluster.
    fireEvent.click(screen.getByRole('button', { pressed: false, name: /heatmap/i }));
    rerender(ui({ selected: { index: 0, from: 'list' } }));
    expect(screen.getByRole('button', { pressed: true, name: /heatmap/i })).toBeTruthy();
  });

  it('the popup OSM button hands the sanitized url to onOpenExternal', () => {
    const onOpenExternal = vi.fn();
    const { container } = render(ui({ onOpenExternal }));
    fireEvent.click(pin(container, '1. Acme') as HTMLElement);
    const osm = [...container.querySelectorAll<HTMLElement>('.cm-popup-btn')].find(
      (b) => !b.classList.contains('is-primary')
    );
    fireEvent.click(osm as HTMLElement);
    expect(onOpenExternal).toHaveBeenCalledWith('https://www.openstreetmap.org/node/1');
  });

  it('a non-http osmUrl yields a popup without an OSM button', () => {
    const odd = [{ ...companies[0], osmUrl: 'javascript:alert(1)' }] as NearbyCompany[];
    const { container } = render(ui({ companies: odd, categories: buildCategories(odd) }));
    fireEvent.click(pin(container, '1. Acme') as HTMLElement);
    expect(container.querySelectorAll('.cm-popup-btn')).toHaveLength(2);
    expect(container.querySelector('.cm-popup-btn.is-primary')).not.toBeNull();
  });

  it('removes every Leaflet node on unmount', () => {
    const { unmount, container } = render(ui());
    expect(container.querySelector('.leaflet-container')).not.toBeNull();
    unmount();
    expect(document.body.querySelectorAll('[class*="leaflet"]')).toHaveLength(0);
  });

  it('builds popups from text nodes only: a hostile name never becomes markup', () => {
    const evil = '<img src=x onerror=alert(1)>';
    const el = popupContent({
      n: 1,
      name: evil,
      distance: '1 km',
      category: '<b>cat</b>',
      address: '<script>alert(1)</script>',
      openOsmLabel: 'OSM',
      searchJobsLabel: 'Jobs',
      companyPageLabel: 'Page',
      onSearchJobs: vi.fn(),
    });
    expect(el.querySelector('img, b, script')).toBeNull();
    expect(el.querySelector('strong')?.textContent).toBe(`1. ${evil}`);
    expect(el.textContent).toContain('<script>alert(1)</script>');
  });

  it('popup buttons call the handlers passed at click time', () => {
    const onSearchJobs = vi.fn();
    const el = popupContent({
      n: 1,
      name: 'A',
      distance: '1 km',
      category: 'c',
      openOsmLabel: 'OSM',
      searchJobsLabel: 'Jobs',
      companyPageLabel: 'Page',
      onSearchJobs,
    });
    fireEvent.click(el.querySelector('.is-primary') as HTMLElement);
    expect(onSearchJobs).toHaveBeenCalledTimes(1);
    // No OSM link given -> no OSM button.
    expect(el.querySelectorAll('button')).toHaveLength(1);

    const onOpenCompany = vi.fn();
    const withPage = popupContent({
      n: 1,
      name: 'A',
      distance: '1 km',
      category: 'c',
      openOsmLabel: 'OSM',
      searchJobsLabel: 'Jobs',
      companyPageLabel: 'Page',
      onSearchJobs,
      onOpenCompany,
    });
    const page = [...withPage.querySelectorAll('button')].find((b) => b.textContent === 'Page');
    fireEvent.click(page as HTMLElement);
    expect(onOpenCompany).toHaveBeenCalledTimes(1);
  });
});
