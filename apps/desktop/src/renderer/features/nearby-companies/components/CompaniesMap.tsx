import L from 'leaflet';
import { useEffect, useRef } from 'react';

import type { NearbyCompany } from '@ajh/shared';
import { TEST_IDS } from '@ajh/test-ids';

import 'leaflet/dist/leaflet.css';
import './companies-map.css';

const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

interface Props {
  center: { lat: number; lon: number };
  radiusKm: number;
  companies: readonly NearbyCompany[];
  selectedIndex: number | null;
  onSelect: (index: number) => void;
  ariaLabel: string;
  centerLabel: string;
  distanceLabel: (c: NearbyCompany) => string;
  /** Accessible name of pin `index` (0-based): "3. Acme GmbH, 1.2 km". */
  pinLabel: (c: NearbyCompany, index: number) => string;
}

function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

/** The numbered pin face (text node only). */
function pinNumber(n: number): HTMLElement {
  const el = document.createElement('span');
  el.textContent = String(n);
  return el;
}

/** A popup body built from text nodes only: company names are untrusted OSM data. */
function popupContent(name: string, distance: string): HTMLElement {
  const root = document.createElement('div');
  const title = document.createElement('strong');
  title.textContent = name;
  const sub = document.createElement('div');
  sub.textContent = distance;
  root.append(title, sub);
  return root;
}

/**
 * Leaflet map (lazy-loaded by the results panel): OSM tiles, the search centre,
 * the radius circle and one keyboard-focusable pin per company. Attribution is
 * rendered by the parent (a Leaflet anchor would navigate the app webview).
 */
export default function CompaniesMap({
  center,
  radiusKm,
  companies,
  selectedIndex,
  onSelect,
  ariaLabel,
  centerLabel,
  distanceLabel,
  pinLabel,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const markersRef = useRef<L.Marker[]>([]);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const distanceRef = useRef(distanceLabel);
  distanceRef.current = distanceLabel;
  const pinLabelRef = useRef(pinLabel);
  pinLabelRef.current = pinLabel;
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const map = L.map(el, {
      attributionControl: false,
      zoomAnimation: !prefersReducedMotion(),
      fadeAnimation: !prefersReducedMotion(),
      markerZoomAnimation: !prefersReducedMotion(),
    });
    L.tileLayer(TILE_URL, { maxZoom: 19 }).addTo(map);

    const origin: L.LatLngTuple = [center.lat, center.lon];
    const circle = L.circle(origin, { radius: radiusKm * 1000, className: 'companies-map-radius' });
    circle.addTo(map);
    mapRef.current = map;
    L.marker(origin, {
      title: centerLabel,
      icon: L.divIcon({ className: 'companies-map-center', iconSize: [16, 16] }),
    }).addTo(map);
    // Not circle.getBounds(): until the map has a view, Leaflet defers attaching layers, so the
    // circle has no map yet and getBounds() throws. toBounds takes the full side length.
    map.fitBounds(L.latLng(origin).toBounds(radiusKm * 2000));

    markersRef.current = companies.map((c, i) => {
      const label = pinLabelRef.current(c, i);
      const marker = L.marker([c.lat, c.lon], {
        title: label,
        icon: L.divIcon({
          className: 'companies-map-pin',
          html: pinNumber(i + 1),
          iconSize: [24, 24],
        }),
      })
        .bindPopup(popupContent(c.name, distanceRef.current(c)))
        .on('click', () => onSelectRef.current(i))
        .addTo(map);
      // divIcon markers get a title but no accessible name of their own.
      marker.getElement()?.setAttribute('aria-label', label);
      return marker;
    });

    return () => {
      map.remove();
      markersRef.current = [];
      mapRef.current = null;
    };
  }, [center.lat, center.lon, radiusKm, companies, centerLabel]);

  // Reflect the list-side selection on the pins.
  useEffect(() => {
    markersRef.current.forEach((m, i) => {
      m.getElement()?.classList.toggle('is-selected', i === selectedIndex);
    });
    // Carry a list-side selection into the map: centre and open that pin.
    const picked = selectedIndex === null ? undefined : markersRef.current[selectedIndex];
    if (picked) {
      mapRef.current?.panTo(picked.getLatLng(), { animate: !prefersReducedMotion() });
      picked.openPopup();
    }
  }, [selectedIndex, companies]);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={ariaLabel}
      data-testid={TEST_IDS.companies.map}
      className="h-80 w-full overflow-hidden rounded-lg border border-[var(--border-clear)]"
    />
  );
}
