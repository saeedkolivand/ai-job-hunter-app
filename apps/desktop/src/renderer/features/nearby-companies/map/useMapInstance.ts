import L from 'leaflet';
import { HeatLayer } from 'leaflet.heat';
import { MarkerClusterGroup } from 'leaflet.markercluster';
import { type RefObject, useEffect, useState } from 'react';

import type { NearbyCompany } from '@ajh/shared';

import { prefersReducedMotion } from '../lib/reduced-motion';
import { clusterIcon, pinIcon, popupContent, type PopupData } from './pins';
import { addSpotlight } from './spotlight';

export const MAX_ZOOM = 19;

/**
 * The plugins' own types are written against Leaflet 2 (generic `Layer`); the app is on 1.9, so
 * their layers lose the `Layer` shape. Runtime is the same class hierarchy.
 */
export const asLayer = (layer: object) => layer as unknown as L.Layer;

export interface MapHandle {
  map: L.Map;
  group: MarkerClusterGroup;
  heat: HeatLayer;
  markers: L.Marker[];
  /** Zoom of the initial fit, to detect "zoomed far out". */
  baseZoom: () => number;
  fit: () => void;
}

export interface MapCallbacks {
  onSelect: (index: number, from: 'map') => void;
  onHover: (index: number | null) => void;
  /** Accessible name of pin `index`. */
  pinLabel: (c: NearbyCompany, index: number) => string;
  popup: (c: NearbyCompany, index: number) => PopupData;
  onBounds: (bounds: L.LatLngBounds) => void;
  /** Translated accessible name of a cluster bubble holding `count` pins. */
  clusterLabel: (count: number) => string;
  /** Re-applies hover/selection classes to a marker that was (re-)added to the map. */
  paint: (marker: L.Marker, index: number) => void;
}

interface Args {
  containerRef: RefObject<HTMLDivElement | null>;
  center: { lat: number; lon: number };
  radiusKm: number;
  companies: readonly NearbyCompany[];
  slotOf: (c: NearbyCompany) => number;
  callbacks: RefObject<MapCallbacks>;
  centerLabel: string;
}

/** Creates the Leaflet map, its overlays, clustered pins and heat layer for a result set. */
export function useMapInstance({
  containerRef,
  center,
  radiusKm,
  companies,
  slotOf,
  callbacks,
  centerLabel,
}: Args): MapHandle | null {
  const [handle, setHandle] = useState<MapHandle | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const reduce = prefersReducedMotion();
    const map = L.map(el, {
      attributionControl: false,
      zoomControl: false,
      maxZoom: MAX_ZOOM,
      zoomAnimation: !reduce,
      fadeAnimation: !reduce,
      markerZoomAnimation: !reduce,
    });
    const origin: L.LatLngTuple = [center.lat, center.lon];
    // toBounds takes the full side length; the view must exist before layers that read bounds.
    const searchArea = L.latLng(origin).toBounds(radiusKm * 2000);
    // Moves the code makes itself (initial framing, resize refits) must not count as the user
    // moving the map; any other movestart/zoomstart does.
    let pristine = true;
    let own = false;
    const refit = () => {
      own = true;
      map.fitBounds(searchArea, { animate: false });
      own = false;
    };
    const onStart = () => {
      if (!own) pristine = false;
    };
    refit();
    map.on('movestart zoomstart', onStart);
    let baseZoom = map.getZoom();
    const fit = () => {
      // Read live: the preference may have changed since the map mounted.
      if (prefersReducedMotion()) map.fitBounds(searchArea, { animate: false });
      else map.flyToBounds(searchArea, { duration: 0.8 });
    };

    const removeSpotlight = addSpotlight(map, origin, radiusKm);
    L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(map);
    L.marker(origin, {
      title: centerLabel,
      icon: L.divIcon({ className: 'companies-map-center', iconSize: [18, 18] }),
    }).addTo(map);

    // maxZoom is set on the map above, before the cluster group is added.
    const group = new MarkerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: 40,
      spiderfyOnMaxZoom: true,
      animate: !reduce,
      clusterLabel: (cluster) => callbacks.current.clusterLabel(cluster.getChildCount()),
      iconCreateFunction: (cluster) => clusterIcon(cluster.getChildCount()),
    });
    // Handlers resolve through the callbacks ref at click time, never a stale closure.
    const popupData = (c: NearbyCompany, i: number) => {
      const d = callbacks.current.popup(c, i);
      return {
        ...d,
        onOpenOsm: d.onOpenOsm && (() => callbacks.current.popup(c, i).onOpenOsm?.()),
        onOpenCompany: d.onOpenCompany && (() => callbacks.current.popup(c, i).onOpenCompany?.()),
        onSearchJobs: () => callbacks.current.popup(c, i).onSearchJobs(),
      };
    };
    const markers = companies.map((c, i) => {
      const cb = callbacks.current;
      const label = cb.pinLabel(c, i);
      const marker = L.marker([c.lat, c.lon], {
        title: label,
        icon: pinIcon(i + 1, slotOf(c)),
        riseOnHover: true,
      })
        .bindPopup(popupContent(popupData(c, i)), { offset: [0, -8], autoPanPadding: [60, 60] })
        .on('click', () => callbacks.current.onSelect(i, 'map'))
        .on('mouseover', () => callbacks.current.onHover(i))
        .on('mouseout', () => callbacks.current.onHover(null))
        .on('add', () => {
          // divIcon markers get a title but no accessible name; clustered ones re-add on zoom.
          marker.getElement()?.setAttribute('aria-label', label);
          callbacks.current.paint(marker, i);
        });
      return marker;
    });
    group.addLayers(markers);
    map.addLayer(asLayer(group));
    const heat = new HeatLayer(
      companies.map((c) => L.latLng(c.lat, c.lon)),
      {
        radius: 38,
        blur: 28,
        minOpacity: 0.35,
        max: 1,
        gradient: { 0.2: 'teal', 0.5: 'turquoise', 0.75: 'gold', 1: 'tomato' },
      }
    );

    const onMoveEnd = () => callbacks.current.onBounds(map.getBounds());
    map.on('moveend', onMoveEnd);
    onMoveEnd();

    // The pane is sized by flex layout and a draggable divider: follow it, and keep the initial
    // framing only until the user has moved the map themselves.
    const ro =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(() => {
            own = true;
            map.invalidateSize({ pan: false });
            own = false;
            if (pristine && el.clientWidth > 0) {
              refit();
              baseZoom = map.getZoom();
            }
          });
    ro?.observe(el);

    setHandle({ map, group, heat, markers, baseZoom: () => baseZoom, fit });
    return () => {
      ro?.disconnect();
      map.off('movestart zoomstart', onStart);
      map.off('moveend', onMoveEnd);
      removeSpotlight();
      map.remove();
      setHandle(null);
    };
  }, [containerRef, callbacks, center.lat, center.lon, radiusKm, companies, centerLabel, slotOf]);

  return handle;
}
