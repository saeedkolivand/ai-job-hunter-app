import { type RefObject, useEffect } from 'react';

import { isTypingTarget } from '@/hooks/use-keyboard-shortcuts';

interface ViewerKeyHandlers {
  /** The scroll region — arrows pan it (not page) while it overflows sideways. */
  regionRef: RefObject<HTMLElement | null>;
  canPrev: boolean;
  canNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomReset: () => void;
}

/**
 * Viewer shortcuts while it is open: arrows step documents, +/-/0 zoom.
 * Escape is the ModalShell's. Never hijacks typing, modified chords, an already
 * handled key, or arrows that would pan a horizontally overflowing region; only
 * prevents default when the key actually did something.
 */
export function useViewerKeys({
  regionRef,
  canPrev,
  canNext,
  onPrev,
  onNext,
  onZoomIn,
  onZoomOut,
  onZoomReset,
}: ViewerKeyHandlers) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      if (isTypingTarget(e.target)) return;
      const region = regionRef.current;
      const panning =
        region !== null &&
        e.target instanceof Node &&
        region.contains(e.target) &&
        region.scrollWidth > region.clientWidth;
      let action: (() => void) | undefined;
      if (e.key === 'ArrowLeft') action = canPrev && !panning ? onPrev : undefined;
      else if (e.key === 'ArrowRight') action = canNext && !panning ? onNext : undefined;
      else if (e.key === '+' || e.key === '=') action = onZoomIn;
      else if (e.key === '-') action = onZoomOut;
      else if (e.key === '0') action = onZoomReset;
      if (!action) return;
      e.preventDefault();
      action();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [regionRef, canPrev, canNext, onPrev, onNext, onZoomIn, onZoomOut, onZoomReset]);
}
