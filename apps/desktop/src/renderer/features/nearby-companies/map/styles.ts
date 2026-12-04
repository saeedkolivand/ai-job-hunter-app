import humanitarianThumb from './thumbs/humanitarian.png';
import terrainThumb from './thumbs/terrain.png';

/** Map tile styles (all OSM-based, no API keys). Filter styles reuse the standard tiles. */
export type MapStyleId = 'muted' | 'dark' | 'standard' | 'humanitarian' | 'terrain';

export interface MapStyle {
  id: MapStyleId;
  url: string;
  subdomains: string;
  /** Highest zoom the host serves; the map keeps zooming (overzoom) past it. */
  maxNativeZoom: number;
  /**
   * Picker preview shipped with the app. Styles hosted off openstreetmap.org use one, so merely
   * opening the picker never contacts their tile servers (only choosing the style does).
   */
  bundledThumb?: string;
  /** CSS class (companies-map.css) applying the colour filter to the tile layer. */
  filterClass?: string;
  /** Extra attribution segment beyond OpenStreetMap contributors. */
  extra?: { key: 'attributionHot' | 'attributionTopo'; url: string };
}

const OSM_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

const MUTED: MapStyle = {
  id: 'muted',
  url: OSM_URL,
  subdomains: 'a',
  maxNativeZoom: 19,
  filterClass: 'cm-tiles-muted',
};
const DARK: MapStyle = { ...MUTED, id: 'dark', filterClass: 'cm-tiles-dark' };

export const MAP_STYLES: readonly MapStyle[] = [
  MUTED,
  DARK,
  { id: 'standard', url: OSM_URL, subdomains: 'a', maxNativeZoom: 19 },
  {
    id: 'humanitarian',
    // The bare host 404s: the subdomain is required.
    url: 'https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png',
    subdomains: 'abc',
    maxNativeZoom: 19,
    bundledThumb: humanitarianThumb,
    extra: { key: 'attributionHot', url: 'https://www.hotosm.org/' },
  },
  {
    id: 'terrain',
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    subdomains: 'abc',
    maxNativeZoom: 17,
    bundledThumb: terrainThumb,
    extra: { key: 'attributionTopo', url: 'https://opentopomap.org/about' },
  },
];

export const MAP_STYLE_STORAGE_KEY = 'ajh.companies.mapStyle';

export function styleById(id: string | null | undefined): MapStyle | undefined {
  return MAP_STYLES.find((s) => s.id === id);
}

/** The style used until the user picks one: Dark in a dark app, Muted in light. */
export function defaultStyle(dark: boolean): MapStyle {
  return dark ? DARK : MUTED;
}

/**
 * Picker thumbnail: the real tile under `lat/lon` at `zoom` for styles served by
 * tile.openstreetmap.org, the bundled preview for the others.
 */
export function thumbnailUrl(style: MapStyle, lat: number, lon: number, zoom = 11): string {
  if (style.bundledThumb) return style.bundledThumb;
  const n = 2 ** zoom;
  const x = Math.floor(((lon + 180) / 360) * n);
  const rad = (lat * Math.PI) / 180;
  const y = Math.floor(((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n);
  return style.url
    .replace('{s}', style.subdomains.charAt(0))
    .replace('{z}', String(zoom))
    .replace('{x}', String(x))
    .replace('{y}', String(y));
}
