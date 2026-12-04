import L from 'leaflet';

function span(text: string): HTMLElement {
  const el = document.createElement('span');
  el.textContent = text;
  return el;
}

/** Category-coloured numbered pin (text node only). */
export function pinIcon(n: number, slot: number): L.DivIcon {
  return L.divIcon({
    className: `companies-map-pin cm-cat-${slot}`,
    html: span(String(n)),
    iconSize: [26, 26],
  });
}

/** Surface-coloured cluster bubble with a brand ring and the count. */
export function clusterIcon(count: number): L.DivIcon {
  const d = count > 9 ? 44 : 36;
  return L.divIcon({ className: 'cm-cluster', html: span(String(count)), iconSize: [d, d] });
}

export interface PopupData {
  n: number;
  name: string;
  distance: string;
  category: string;
  address?: string | null;
  openOsmLabel: string;
  searchJobsLabel: string;
  companyPageLabel: string;
  onOpenOsm?: () => void;
  onSearchJobs: () => void;
  onOpenCompany?: () => void;
}

function action(label: string, onClick: () => void, primary: boolean): HTMLElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = primary ? 'cm-popup-btn is-primary' : 'cm-popup-btn';
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}

/** A popup body built from text nodes only: company names and addresses are untrusted OSM data. */
export function popupContent(d: PopupData): HTMLElement {
  const root = document.createElement('div');
  root.className = 'cm-popup';
  const title = document.createElement('strong');
  title.textContent = `${d.n}. ${d.name}`;
  const meta = document.createElement('div');
  meta.className = 'cm-popup-meta';
  meta.textContent = `${d.distance} · ${d.category}`;
  root.append(title, meta);
  if (d.address) {
    const addr = document.createElement('div');
    addr.className = 'cm-popup-meta';
    addr.textContent = d.address;
    root.append(addr);
  }
  const row = document.createElement('div');
  row.className = 'cm-popup-actions';
  if (d.onOpenOsm) row.append(action(d.openOsmLabel, d.onOpenOsm, false));
  if (d.onOpenCompany) row.append(action(d.companyPageLabel, d.onOpenCompany, false));
  row.append(action(d.searchJobsLabel, d.onSearchJobs, true));
  root.append(row);
  return root;
}
