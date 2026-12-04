import type L from 'leaflet';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import type { NearbyCompany } from '@ajh/shared';
import { TEST_IDS } from '@ajh/test-ids';
import { useTranslation } from '@ajh/translations';

import { safeHttpUrl } from '@/lib/safe-http-url';

import { useMapStyle } from '../hooks/useMapPrefs';
import { ownCategoryLabel } from '../lib/helpers';
import type { Categories } from '../map/categories';
import { CategoryLegend } from '../map/CategoryLegend';
import { CountChip, MapAttribution, SearchAreaPill } from '../map/MapStatusOverlays';
import { MapToolButtons } from '../map/MapToolButtons';
import { StylePicker } from '../map/StylePicker';
import { type MapCallbacks, useMapInstance } from '../map/useMapInstance';
import {
  type MapPick,
  paintMarker,
  useMapSync,
  useTileStyle,
  useVisibility,
} from '../map/useMapLayers';

import 'leaflet/dist/leaflet.css';
import './companies-map.css';

interface Props {
  center: { lat: number; lon: number };
  radiusKm: number;
  companies: readonly NearbyCompany[];
  /** Category colours/legend for `companies`. */
  categories: Categories;
  /** Category keys switched off in the legend. */
  hiddenKeys: ReadonlySet<string>;
  hovered: MapPick;
  selected: MapPick;
  onSelect: (index: number, from: 'map') => void;
  onHover: (index: number | null, from: 'map') => void;
  onBounds: (bounds: L.LatLngBounds) => void;
  /** Companies shown in the list (after the legend / in-view filters). */
  visibleCount: number;
  inViewOnly: boolean;
  onSearchArea: (lat: number, lon: number) => void;
  onToggleCategory: (key: string) => void;
  onOpenExternal: (url: string) => void;
  onSearchJobs: (name: string) => void;
  onOpenCompany: (name: string) => void;
  ariaLabel: string;
  centerLabel: string;
  distanceLabel: (c: NearbyCompany) => string;
  /** Accessible name of pin `index` (0-based): "3. Acme GmbH, 1.2 km". */
  pinLabel: (c: NearbyCompany, index: number) => string;
}

/**
 * Leaflet map (lazy-loaded by the results panel): style-switchable OSM tiles, radius spotlight,
 * clustered category-coloured pins, heatmap and glass controls (React overlays above the map).
 */
export default function CompaniesMap(props: Props) {
  const { t } = useTranslation();
  const { center, radiusKm, companies, categories, hiddenKeys, hovered, selected } = props;
  const wrapperRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useMapStyle();
  const [heatOn, setHeatOn] = useState(false);
  const [locateMessage, setLocateMessage] = useState<string | null>(null);

  // The message is transient: it clears itself.
  useEffect(() => {
    if (!locateMessage) return;
    const id = window.setTimeout(() => setLocateMessage(null), 6000);
    return () => window.clearTimeout(id);
  }, [locateMessage]);

  const state = useRef({ hovered, selected });
  useLayoutEffect(() => {
    state.current = { hovered, selected };
  });
  const callbacks = useRef<MapCallbacks>(null as unknown as MapCallbacks);
  // Assigned in a layout effect (not during render) so a discarded render never leaks; it runs
  // before the passive effects that read it.
  useLayoutEffect(() => {
    callbacks.current = {
      onSelect: props.onSelect,
      onHover: (i) => props.onHover(i, 'map'),
      onBounds: props.onBounds,
      clusterLabel: (count) => t('companies.map.clusterLabel', { count }),
      pinLabel: props.pinLabel,
      paint: (m, i) => paintMarker(m, i, state.current.hovered, state.current.selected),
      popup: (c, i) => {
        const osm = safeHttpUrl(c.osmUrl);
        return {
          n: i + 1,
          name: c.name,
          distance: props.distanceLabel(c),
          category: ownCategoryLabel(c.category),
          address: c.address,
          openOsmLabel: t('companies.openOsm'),
          searchJobsLabel: t('companies.searchJobs'),
          onOpenOsm: osm ? () => props.onOpenExternal(osm) : undefined,
          companyPageLabel: t('companies.companyPage'),
          onSearchJobs: () => props.onSearchJobs(c.name),
          onOpenCompany: c.name.trim() ? () => props.onOpenCompany(c.name.trim()) : undefined,
        };
      },
    };
  });

  const handle = useMapInstance({
    containerRef,
    center,
    radiusKm,
    companies,
    slotOf: categories.slotOf,
    callbacks,
    centerLabel: props.centerLabel,
  });
  useTileStyle(handle, style);
  useVisibility(handle, companies, hiddenKeys, categories.keyOf, heatOn);
  useMapSync(handle, hovered, selected);

  return (
    <div ref={wrapperRef} className="cm-wrap">
      <div
        ref={containerRef}
        role="region"
        aria-label={props.ariaLabel}
        data-testid={TEST_IDS.companies.map}
        className="cm-map"
      />
      <MapToolButtons
        handle={handle}
        wrapperRef={wrapperRef}
        heatOn={heatOn}
        onHeatToggle={() => setHeatOn((v) => !v)}
        onLocateError={setLocateMessage}
      />
      <StylePicker handle={handle} style={style} onChange={setStyle} center={center} />
      <CountChip count={props.visibleCount} radiusKm={radiusKm} inViewOnly={props.inViewOnly} />
      <SearchAreaPill
        handle={handle}
        origin={center}
        radiusKm={radiusKm}
        onSearchArea={props.onSearchArea}
      />
      <CategoryLegend
        entries={categories.entries}
        hidden={hiddenKeys}
        onToggle={props.onToggleCategory}
      />
      {locateMessage && (
        <p role="status" className="cm-overlay cm-locate-msg cm-glass">
          {locateMessage}
        </p>
      )}
      <MapAttribution style={style} onOpenExternal={props.onOpenExternal} />
    </div>
  );
}
