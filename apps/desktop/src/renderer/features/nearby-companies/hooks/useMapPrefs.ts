import { useEffect, useState } from 'react';

import {
  SPLIT_DEFAULT_PX,
  SPLIT_MAX_PX,
  SPLIT_MIN_PX,
  SPLIT_WIDTH_STORAGE_KEY,
} from '../constants';
import { defaultStyle, MAP_STYLE_STORAGE_KEY, type MapStyle, styleById } from '../map/styles';

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Private mode / quota: the choice just doesn't persist.
  }
}

/** Whether the app is in its dark colour scheme (follows live theme changes). */
export function useIsDark(): boolean {
  const root = document.documentElement;
  const [dark, setDark] = useState(() => root.dataset.colorScheme !== 'light');
  useEffect(() => {
    const sync = () => setDark(root.dataset.colorScheme !== 'light');
    const obs = new MutationObserver(sync);
    obs.observe(root, { attributes: true, attributeFilter: ['data-color-scheme'] });
    return () => obs.disconnect();
  }, [root]);
  return dark;
}

/** Map style: an explicit, persisted choice wins; otherwise Dark/Muted by the app's scheme. */
export function useMapStyle(): [MapStyle, (id: MapStyle['id']) => void] {
  const dark = useIsDark();
  const [chosen, setChosen] = useState(() => styleById(read(MAP_STYLE_STORAGE_KEY)));
  const choose = (id: MapStyle['id']) => {
    setChosen(styleById(id));
    write(MAP_STYLE_STORAGE_KEY, id);
  };
  return [chosen ?? defaultStyle(dark), choose];
}

export const clampSplit = (px: number) => Math.min(SPLIT_MAX_PX, Math.max(SPLIT_MIN_PX, px));

/** List-pane width of the split view, clamped and remembered across sessions. */
export function useSplitWidth(): [number, (px: number) => void, () => void] {
  const [width, setWidth] = useState(() => {
    const saved = Number(read(SPLIT_WIDTH_STORAGE_KEY));
    return Number.isFinite(saved) && saved > 0 ? clampSplit(saved) : SPLIT_DEFAULT_PX;
  });
  const set = (px: number) => {
    const next = clampSplit(px);
    setWidth(next);
    write(SPLIT_WIDTH_STORAGE_KEY, String(Math.round(next)));
  };
  return [width, set, () => set(SPLIT_DEFAULT_PX)];
}
