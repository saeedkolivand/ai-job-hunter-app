import { RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';

import { useTranslation } from '@ajh/translations';
import { Button, cn } from '@ajh/ui';

import type { MapStyle } from './styles';
import type { MapHandle } from './useMapInstance';

const OSM_COPYRIGHT_URL = 'https://www.openstreetmap.org/copyright';
/** The map centre moved further than this share of the radius from the search centre. */
const MOVED_RATIO = 0.6;

interface ChipProps {
  count: number;
  radiusKm: number;
  inViewOnly: boolean;
}

/** Top-centre "N companies · within X km" (or "in view") chip. */
export function CountChip({ count, radiusKm, inViewOnly }: ChipProps) {
  const { t } = useTranslation();
  return (
    <div role="status" className="cm-overlay cm-tc cm-glass cm-chip">
      {inViewOnly
        ? t('companies.map.chipInView', { count })
        : t('companies.map.chipCount', { count, radius: radiusKm })}
    </div>
  );
}

interface SearchAreaProps {
  handle: MapHandle | null;
  origin: { lat: number; lon: number };
  radiusKm: number;
  onSearchArea: (lat: number, lon: number) => void;
}

/** "Search this area" pill: offered once the map has moved well away from the search. */
export function SearchAreaPill({ handle, origin, radiusKm, onSearchArea }: SearchAreaProps) {
  const { t } = useTranslation();
  const [moved, setMoved] = useState(false);
  useEffect(() => {
    if (!handle) return;
    const { map } = handle;
    const check = () => {
      const far =
        map.getCenter().distanceTo([origin.lat, origin.lon]) > radiusKm * 1000 * MOVED_RATIO;
      setMoved(far || map.getZoom() < handle.baseZoom() - 2);
    };
    map.on('moveend', check);
    return () => void map.off('moveend', check);
  }, [handle, origin.lat, origin.lon, radiusKm]);
  return (
    <div className={cn('cm-overlay cm-here-wrap', moved && 'is-shown')}>
      <Button
        variant="unstyled"
        className="cm-here"
        tabIndex={moved ? 0 : -1}
        aria-hidden={!moved}
        onClick={() => {
          // wrap(): panning across the antimeridian leaves an out-of-range longitude the backend rejects.
          const c = handle?.map.getCenter().wrap();
          if (c) onSearchArea(c.lat, c.lng);
        }}
      >
        <RefreshCw size={15} aria-hidden="true" />
        {t('companies.map.searchArea')}
      </Button>
    </div>
  );
}

interface AttributionProps {
  style: MapStyle;
  onOpenExternal: (url: string) => void;
}

/** Attribution that follows the active style; buttons, since an anchor would navigate the webview. */
export function MapAttribution({ style, onOpenExternal }: AttributionProps) {
  const { t } = useTranslation();
  const link = 'cm-attr-link';
  const extra = style.extra;
  return (
    <p className="cm-overlay cm-br cm-attr">
      ©{' '}
      <Button variant="unstyled" className={link} onClick={() => onOpenExternal(OSM_COPYRIGHT_URL)}>
        {t('companies.map.attribution')}
      </Button>
      {extra && (
        <>
          {' · '}
          <Button variant="unstyled" className={link} onClick={() => onOpenExternal(extra.url)}>
            {t(`companies.map.${extra.key}`)}
          </Button>
        </>
      )}
    </p>
  );
}
