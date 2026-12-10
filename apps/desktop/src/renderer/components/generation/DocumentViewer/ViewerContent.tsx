import { type ReactNode, useCallback, useRef, useState } from 'react';

import { useTranslation } from '@ajh/translations';
import { Image } from '@ajh/ui';

import type { ViewerItem } from './types';
import { useViewerKeys } from './useViewerKeys';
import { ViewerToolbar } from './ViewerToolbar';

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 4;
const ZOOM_STEP = 0.25;

interface ViewerContentProps {
  items: ViewerItem[];
  index: number;
  onIndexChange: (index: number) => void;
  onClose: () => void;
  titleId: string;
  /** Optional per-item actions rendered under the pages (e.g. "Use this template"). */
  renderActions?: (item: ViewerItem) => ReactNode;
}

/**
 * Mounted only while the viewer is open, so zoom resets to fit-to-width on every
 * open but survives paging — comparing two documents at the same scale.
 */
export function ViewerContent({
  items,
  index,
  onIndexChange,
  onClose,
  titleId,
  renderActions,
}: ViewerContentProps) {
  const { t } = useTranslation();
  const [zoom, setZoom] = useState(1);
  const regionRef = useRef<HTMLDivElement>(null);
  const item = items[index];
  const total = items.length;

  const goTo = useCallback(
    (next: number) => {
      if (next >= 0 && next < total) onIndexChange(next);
    },
    [total, onIndexChange]
  );
  const onPrev = useCallback(() => goTo(index - 1), [goTo, index]);
  const onNext = useCallback(() => goTo(index + 1), [goTo, index]);
  const onZoomIn = useCallback(() => setZoom((z) => Math.min(MAX_ZOOM, z + ZOOM_STEP)), []);
  const onZoomOut = useCallback(() => setZoom((z) => Math.max(MIN_ZOOM, z - ZOOM_STEP)), []);
  const onZoomReset = useCallback(() => setZoom(1), []);
  useViewerKeys({
    regionRef,
    canPrev: index > 0,
    canNext: index < total - 1,
    onPrev,
    onNext,
    onZoomIn,
    onZoomOut,
    onZoomReset,
  });

  if (!item) return null;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <ViewerToolbar
        titleId={titleId}
        title={item.title}
        index={index}
        total={total}
        percent={Math.round(zoom * 100)}
        canZoomIn={zoom < MAX_ZOOM}
        canZoomOut={zoom > MIN_ZOOM}
        onPrev={onPrev}
        onNext={onNext}
        onZoomIn={onZoomIn}
        onZoomOut={onZoomOut}
        onZoomReset={onZoomReset}
        onClose={onClose}
      />
      <div
        ref={regionRef}
        role="region"
        aria-labelledby={titleId}
        tabIndex={0}
        className="min-h-0 flex-1 overflow-auto bg-muted/40 p-4"
      >
        {item.pages.length === 0 ? (
          <p className="text-center text-sm text-foreground/50">{t('documentViewer.empty')}</p>
        ) : (
          <div className="mx-auto flex flex-col gap-4" style={{ width: `${zoom * 100}%` }}>
            {item.pages.map((src, i) => (
              <Image
                key={`${i}-${src}`}
                src={src}
                alt={t('documentViewer.pageAlt', {
                  title: item.title,
                  page: i + 1,
                  pages: item.pages.length,
                })}
                preview={false}
                rootClassName="w-full rounded bg-white shadow-sm"
                className="w-full"
              />
            ))}
          </div>
        )}
      </div>
      {renderActions && (
        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-[var(--border-clear)] px-3 py-2">
          {renderActions(item)}
        </div>
      )}
    </div>
  );
}
