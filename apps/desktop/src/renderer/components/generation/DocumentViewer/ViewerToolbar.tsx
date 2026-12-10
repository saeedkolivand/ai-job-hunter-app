import { ChevronLeft, ChevronRight, Maximize2, X, ZoomIn, ZoomOut } from 'lucide-react';

import { useTranslation } from '@ajh/translations';
import { Button } from '@ajh/ui';

interface ViewerToolbarProps {
  titleId: string;
  title: string;
  index: number;
  total: number;
  percent: number;
  canZoomIn: boolean;
  canZoomOut: boolean;
  onPrev: () => void;
  onNext: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomReset: () => void;
  onClose: () => void;
}

export function ViewerToolbar({
  titleId,
  title,
  index,
  total,
  percent,
  canZoomIn,
  canZoomOut,
  onPrev,
  onNext,
  onZoomIn,
  onZoomOut,
  onZoomReset,
  onClose,
}: ViewerToolbarProps) {
  const { t } = useTranslation();
  const many = total > 1;
  return (
    <div
      role="toolbar"
      aria-label={t('documentViewer.toolbar')}
      className="flex flex-wrap items-center gap-2 border-b border-[var(--border-clear)] px-3 py-2"
    >
      {many && (
        <>
          <Button
            variant="ghost"
            size="sm"
            aria-label={t('documentViewer.previous')}
            disabled={index <= 0}
            onClick={onPrev}
          >
            <ChevronLeft size={16} />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            aria-label={t('documentViewer.next')}
            disabled={index >= total - 1}
            onClick={onNext}
          >
            <ChevronRight size={16} />
          </Button>
        </>
      )}
      <h2 id={titleId} className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">
        {title}
      </h2>
      {many && (
        <p role="status" aria-live="polite" className="text-xs text-foreground/60">
          <span aria-hidden="true">
            {t('documentViewer.position', { current: index + 1, total })}
          </span>
          <span className="sr-only">
            {t('documentViewer.announce', { title, current: index + 1, total })}
          </span>
        </p>
      )}
      <Button
        variant="ghost"
        size="sm"
        aria-label={t('documentViewer.zoomOut')}
        disabled={!canZoomOut}
        onClick={onZoomOut}
      >
        <ZoomOut size={16} />
      </Button>
      <span className="min-w-[3.5rem] text-center text-xs tabular-nums text-foreground/70">
        <span aria-hidden="true">{percent}%</span>
        <span className="sr-only" role="status">
          {t('documentViewer.zoomLevel', { percent })}
        </span>
      </span>
      <Button
        variant="ghost"
        size="sm"
        aria-label={t('documentViewer.zoomIn')}
        disabled={!canZoomIn}
        onClick={onZoomIn}
      >
        <ZoomIn size={16} />
      </Button>
      <Button
        variant="ghost"
        size="sm"
        aria-label={t('documentViewer.zoomReset')}
        onClick={onZoomReset}
      >
        <Maximize2 size={16} />
      </Button>
      <Button variant="ghost" size="sm" aria-label={t('documentViewer.close')} onClick={onClose}>
        <X size={16} />
      </Button>
    </div>
  );
}
