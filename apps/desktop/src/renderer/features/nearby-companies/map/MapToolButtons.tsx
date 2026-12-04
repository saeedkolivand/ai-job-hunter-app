import L from 'leaflet';
import { Flame, LocateFixed, Maximize2, Minimize2, Minus, Plus, Scan } from 'lucide-react';
import { type RefObject, useEffect, useRef, useState } from 'react';

import { useTranslation } from '@ajh/translations';
import { Button, cn } from '@ajh/ui';

import { prefersReducedMotion } from '../lib/reduced-motion';
import type { MapHandle } from './useMapInstance';

interface IconButtonProps {
  label: string;
  onClick: () => void;
  pressed?: boolean;
  children: React.ReactNode;
}

export function IconButton({ label, onClick, pressed, children }: IconButtonProps) {
  return (
    <Button
      variant="unstyled"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      onClick={onClick}
      className={cn('cm-ib', pressed && 'is-on')}
    >
      {children}
    </Button>
  );
}

interface Props {
  handle: MapHandle | null;
  wrapperRef: RefObject<HTMLDivElement | null>;
  heatOn: boolean;
  onHeatToggle: () => void;
  onLocateError: (message: string) => void;
}

/** Glass zoom / fit / locate / fullscreen stacks (top-left) and the heatmap toggle. */
export function MapToolButtons({ handle, wrapperRef, heatOn, onHeatToggle, onLocateError }: Props) {
  const { t } = useTranslation();
  const [fullscreen, setFullscreen] = useState(false);
  const me = useRef<L.Marker | null>(null);

  useEffect(() => {
    const sync = () => setFullscreen(document.fullscreenElement === wrapperRef.current);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, [wrapperRef]);
  useEffect(() => () => void me.current?.remove(), [handle]);

  const locate = () => {
    const map = handle?.map;
    if (!map) return;
    const done = () => map.off('locationfound', found).off('locationerror', failed);
    const found = (e: L.LocationEvent) => {
      done();
      me.current?.remove();
      me.current = L.marker(e.latlng, {
        interactive: false,
        keyboard: false,
        icon: L.divIcon({ className: 'cm-me', iconSize: [16, 16] }),
      }).addTo(map);
      map.flyTo(e.latlng, Math.max(map.getZoom(), 14), {
        animate: !prefersReducedMotion(),
        duration: 0.8,
      });
    };
    const failed = (e: L.ErrorEvent) => {
      done();
      // Geolocation may be unavailable in the desktop webview: say so, never fail silently.
      onLocateError(
        e.code === 1 ? t('companies.map.locateDenied') : t('companies.map.locateFailed')
      );
    };
    map.on('locationfound', found).on('locationerror', failed);
    map.locate({ setView: false, maxZoom: 14 });
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void wrapperRef.current?.requestFullscreen?.();
  };

  return (
    <>
      <div className="cm-overlay cm-tl">
        <div className="cm-glass cm-stack">
          <IconButton label={t('companies.map.zoomIn')} onClick={() => handle?.map.zoomIn()}>
            <Plus size={18} aria-hidden="true" />
          </IconButton>
          <IconButton label={t('companies.map.zoomOut')} onClick={() => handle?.map.zoomOut()}>
            <Minus size={18} aria-hidden="true" />
          </IconButton>
        </div>
        <div className="cm-glass cm-stack">
          <IconButton label={t('companies.map.fitArea')} onClick={() => handle?.fit()}>
            <Scan size={18} aria-hidden="true" />
          </IconButton>
          <IconButton label={t('companies.map.myLocation')} onClick={locate}>
            <LocateFixed size={18} aria-hidden="true" />
          </IconButton>
          {document.fullscreenEnabled && (
            <IconButton
              label={fullscreen ? t('companies.map.exitFullscreen') : t('companies.map.fullscreen')}
              pressed={fullscreen}
              onClick={toggleFullscreen}
            >
              {fullscreen ? (
                <Minimize2 size={18} aria-hidden="true" />
              ) : (
                <Maximize2 size={18} aria-hidden="true" />
              )}
            </IconButton>
          )}
        </div>
      </div>
      <div className="cm-overlay cm-tr-lower">
        <div className="cm-glass cm-stack">
          <IconButton label={t('companies.map.heatmap')} pressed={heatOn} onClick={onHeatToggle}>
            <Flame size={18} aria-hidden="true" />
          </IconButton>
        </div>
      </div>
    </>
  );
}
