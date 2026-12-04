import { type RefObject, useEffect, useState } from 'react';

const BOTTOM_GAP_PX = 16;

function scrollParent(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const overflowY = getComputedStyle(p).overflowY;
    if (overflowY === 'auto' || overflowY === 'scroll') return p;
  }
  return null;
}

/**
 * Pixel height that makes `ref` end at the bottom of its scroll container's visible area (never
 * below `minPx`), measured from the element's position in the scroller so it does not depend on
 * the current scroll offset. `undefined` until measured / while inactive.
 */
export function useFitHeight(
  ref: RefObject<HTMLElement | null>,
  active: boolean,
  remeasureKey: unknown,
  minPx = 448
): number | undefined {
  const [height, setHeight] = useState<number>();
  useEffect(() => {
    const el = ref.current;
    if (!active || !el) return;
    const measure = () => {
      const scroller = scrollParent(el);
      const viewH = scroller ? scroller.clientHeight : window.innerHeight;
      const scrollerTop = scroller?.getBoundingClientRect().top ?? 0;
      const top = el.getBoundingClientRect().top - scrollerTop + (scroller?.scrollTop ?? 0);
      setHeight(Math.max(minPx, Math.floor(viewH - top - BOTTOM_GAP_PX)));
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [ref, active, remeasureKey, minPx]);
  return active ? height : undefined;
}
