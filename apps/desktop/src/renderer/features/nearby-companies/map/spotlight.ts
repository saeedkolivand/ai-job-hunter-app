import L from 'leaflet';

/**
 * Dims everything outside the search radius. The outer ring is the padded current view, not the
 * whole world: a world-sized outer ring renders wrong at high zoom (the hole gets dimmed).
 */
export function addSpotlight(map: L.Map, origin: L.LatLngTuple, radiusKm: number) {
  const circle = L.circle(origin, { radius: radiusKm * 1000, className: 'companies-map-radius' });
  const mask = L.polygon([], { className: 'cm-spotlight', interactive: false, stroke: false });
  // Not circle.getBounds(): the circle has no map yet, so it throws until the map has a view.
  const ring = (): L.LatLng[] => {
    const pts: L.LatLng[] = [];
    const cosLat = Math.cos((origin[0] * Math.PI) / 180);
    for (let k = 0; k < 96; k++) {
      const a = (k / 96) * 2 * Math.PI;
      pts.push(
        L.latLng(
          origin[0] + (radiusKm / 111.2) * Math.cos(a),
          origin[1] + (radiusKm / (111.2 * cosLat)) * Math.sin(a)
        )
      );
    }
    return pts;
  };
  const update = () => {
    const b = map.getBounds().pad(0.5);
    mask.setLatLngs([
      [b.getNorthWest(), b.getNorthEast(), b.getSouthEast(), b.getSouthWest()],
      ring(),
    ]);
  };
  mask.addTo(map);
  circle.addTo(map);
  update();
  map.on('moveend zoomend', update);
  return () => {
    map.off('moveend zoomend', update);
    mask.remove();
    circle.remove();
  };
}
