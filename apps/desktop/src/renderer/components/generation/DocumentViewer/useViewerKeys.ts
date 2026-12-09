import { useEffect } from 'react';

interface ViewerKeyHandlers {
  onPrev: () => void;
  onNext: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomReset: () => void;
}

/**
 * Viewer shortcuts while it is open: arrows step documents, +/-/0 zoom.
 * Escape is the ModalShell's. Modified chords are left to the browser.
 */
export function useViewerKeys({
  onPrev,
  onNext,
  onZoomIn,
  onZoomOut,
  onZoomReset,
}: ViewerKeyHandlers) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const actions: Record<string, () => void> = {
        ArrowLeft: onPrev,
        ArrowRight: onNext,
        '+': onZoomIn,
        '=': onZoomIn,
        '-': onZoomOut,
        '0': onZoomReset,
      };
      const action = actions[e.key];
      if (!action) return;
      e.preventDefault();
      action();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onPrev, onNext, onZoomIn, onZoomOut, onZoomReset]);
}
