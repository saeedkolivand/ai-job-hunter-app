import { useState } from 'react';

import { VIEW_MODE_STORAGE_KEY, type ViewMode } from '../constants';

function read(): ViewMode {
  try {
    return localStorage.getItem(VIEW_MODE_STORAGE_KEY) === 'map' ? 'map' : 'list';
  } catch {
    return 'list';
  }
}

/** List/Map preference, default List, remembered in localStorage (storage failures are ignored). */
export function useViewMode(): [ViewMode, (mode: ViewMode) => void] {
  const [mode, setMode] = useState<ViewMode>(read);
  const update = (next: ViewMode) => {
    setMode(next);
    try {
      localStorage.setItem(VIEW_MODE_STORAGE_KEY, next);
    } catch {
      // Private mode / quota: the choice just doesn't persist.
    }
  };
  return [mode, update];
}
