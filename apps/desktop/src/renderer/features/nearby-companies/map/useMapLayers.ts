import L from 'leaflet';
import { useEffect, useLayoutEffect, useRef } from 'react';

import type { NearbyCompany } from '@ajh/shared';

import { prefersReducedMotion } from '../lib/reduced-motion';
import type { MapStyle } from './styles';
import { asLayer, type MapHandle, MAX_ZOOM } from './useMapInstance';

export interface MapPick {
  index: number | null;
  /** Which pane caused it, so the other pane reacts (scroll the card / zoom the map). */
  from: 'list' | 'map';
}

/** Hover ("hl") and selection ("sel") classes on a marker's DOM element. */
export function paintMarker(marker: L.Marker, index: number, hovered: MapPick, selected: MapPick) {
  const el = marker.getElement();
  el?.classList.toggle('hl', hovered.index === index);
  el?.classList.toggle('sel', selected.index === index);
}

/** The active tile style; the filter styles are CSS classes on the tile layer. */
export function useTileStyle(handle: MapHandle | null, style: MapStyle) {
  useEffect(() => {
    if (!handle) return;
    const layer = L.tileLayer(style.url, {
      subdomains: style.subdomains,
      maxNativeZoom: style.maxNativeZoom,
      maxZoom: MAX_ZOOM,
      className: style.filterClass ?? '',
    }).addTo(handle.map);
    layer.bringToBack();
    const container = handle.map.getContainer();
    container.classList.toggle('is-dark-style', style.id === 'dark');
    return () => void layer.remove();
  }, [handle, style]);
}

/** Pins/heat follow the legend toggles; heat replaces the clusters while on. */
export function useVisibility(
  handle: MapHandle | null,
  companies: readonly NearbyCompany[],
  hiddenKeys: ReadonlySet<string>,
  keyOf: (c: NearbyCompany) => string,
  heatOn: boolean
) {
  useEffect(() => {
    if (!handle) return;
    const visible = handle.markers.filter((_, i) => {
      const c = companies[i];
      return c !== undefined && !hiddenKeys.has(keyOf(c));
    });
    handle.group.clearLayers();
    handle.group.addLayers(visible);
    handle.heat.setLatLngs(visible.map((m) => m.getLatLng()));
  }, [handle, companies, hiddenKeys, keyOf]);

  useEffect(() => {
    if (!handle) return;
    const { map, group, heat } = handle;
    map.removeLayer(asLayer(heatOn ? group : heat));
    map.addLayer(asLayer(heatOn ? heat : group));
  }, [handle, heatOn]);
}

/** List <-> map sync: hover highlight (pin + its cluster) and selection (ring + zoom/popup). */
export function useMapSync(handle: MapHandle | null, hovered: MapPick, selected: MapPick) {
  const cluster = useRef<HTMLElement | null>(null);
  const zoomed = useRef<MapPick | null>(null);
  const hoveredRef = useRef(hovered);

  // The cluster bubble holding the hovered pin (list hover only). markercluster rebuilds cluster
  // icons on zoom/animation, which drops the class, so it is re-applied from state on those events.
  const highlightCluster = useRef(() => {});
  // Refreshed in a layout effect below: ref writes must not happen during render.
  const compute = () => {
    cluster.current?.classList.remove('hl');
    cluster.current = null;
    const { index, from } = hoveredRef.current;
    const marker = handle && index !== null ? handle.markers[index] : undefined;
    if (!handle || !marker || from !== 'list') return;
    const parent = handle.group.getVisibleParent(marker);
    if (parent && parent !== marker) {
      cluster.current = parent.getElement() ?? null;
      cluster.current?.classList.add('hl');
    }
  };

  useLayoutEffect(() => {
    hoveredRef.current = hovered;
    highlightCluster.current = compute;
  });

  useEffect(() => {
    if (!handle) return;
    handle.markers.forEach((m, i) => paintMarker(m, i, hovered, selected));
    highlightCluster.current();
  }, [handle, hovered, selected]);

  useEffect(() => {
    if (!handle) return;
    const again = () => highlightCluster.current();
    handle.map.on('zoomend', again);
    asLayer(handle.group).on('animationend', again);
    return () => {
      handle.map.off('zoomend', again);
      asLayer(handle.group).off('animationend', again);
    };
  }, [handle]);

  useEffect(() => {
    if (!handle || selected.index === null || selected.from !== 'list') return;
    // A rebuilt handle must not re-zoom to a selection that was already acted on.
    if (zoomed.current === selected) return;
    zoomed.current = selected;
    const marker = handle.markers[selected.index];
    if (!marker) return;
    if (handle.map.hasLayer(asLayer(handle.group)) && handle.group.hasLayer(marker)) {
      handle.group.zoomToShowLayer(marker, () => marker.openPopup());
    } else {
      const zoom = Math.max(handle.map.getZoom(), 14);
      handle.map.flyTo(marker.getLatLng(), zoom, {
        animate: !prefersReducedMotion(),
        duration: 0.8,
      });
    }
  }, [handle, selected]);
}
