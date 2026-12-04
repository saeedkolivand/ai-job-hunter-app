import { Layers } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { useTranslation } from '@ajh/translations';
import { Button, cn } from '@ajh/ui';

import { MAP_STYLES, type MapStyle, thumbnailUrl } from './styles';
import type { MapHandle } from './useMapInstance';

interface Props {
  handle: MapHandle | null;
  style: MapStyle;
  onChange: (id: MapStyle['id']) => void;
  center: { lat: number; lon: number };
}

/** Layers button + glass popover with a thumbnail grid (the real tile under the search centre). */
export function StylePicker({ handle, style, onChange, center }: Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  // Opening moves focus to the active style (Escape returns it to the trigger).
  useEffect(() => {
    if (open) panel.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus();
  }, [open]);

  // Closes on a map click.
  useEffect(() => {
    if (!handle || !open) return;
    const close = () => setOpen(false);
    handle.map.on('click', close);
    return () => void handle.map.off('click', close);
  }, [handle, open]);

  const panelId = 'companies-map-style-panel';
  return (
    <div
      className="cm-overlay cm-tr"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          e.stopPropagation();
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <Button
        ref={trigger}
        variant="unstyled"
        className="cm-glass cm-ib"
        aria-label={t('companies.map.styleButton')}
        title={t('companies.map.styleButton')}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((v) => !v)}
      >
        <Layers size={18} aria-hidden="true" />
      </Button>
      {open && (
        <div
          id={panelId}
          ref={panel}
          role="dialog"
          aria-label={t('companies.map.styleTitle')}
          className="cm-glass cm-panel"
        >
          <h4>{t('companies.map.styleTitle')}</h4>
          <div className="cm-style-grid">
            {MAP_STYLES.map((s) => (
              <Button
                key={s.id}
                variant="unstyled"
                aria-pressed={s.id === style.id}
                onClick={() => {
                  onChange(s.id);
                  setOpen(false);
                  trigger.current?.focus();
                }}
                className={cn('cm-style-opt', s.id === style.id && 'is-on')}
              >
                <span
                  aria-hidden="true"
                  className={cn('cm-th', s.filterClass)}
                  style={{ backgroundImage: `url(${thumbnailUrl(s, center.lat, center.lon)})` }}
                />
                {t(`companies.map.styles.${s.id}`)}
              </Button>
            ))}
          </div>
          <p className="cm-thumb-credit">{t('companies.map.thumbCredit')}</p>
        </div>
      )}
    </div>
  );
}
