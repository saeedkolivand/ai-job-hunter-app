import { useState } from 'react';

export type PanelKey = 'score' | 'review' | 'customize' | 'jobAd';

type Flags = Record<PanelKey, boolean>;

const CLOSED: Flags = {
  score: false,
  review: false,
  customize: false,
  jobAd: false,
};

/**
 * Open/closed state of the results panels — closed by default, any number may be open. Session-only.
 * `autoOpen` is read every render: a panel opens the FIRST time its flag is true (the flag may arrive
 * after mount, e.g. needsReview from a late-loading runs query) and never again, so a panel the user
 * closed is not re-opened.
 */
export function useOutputPanels(autoOpen: Partial<Flags> = {}) {
  const [open, setOpen] = useState(CLOSED);
  const [fired, setFired] = useState<Partial<Flags>>({});
  const due = (Object.keys(autoOpen) as PanelKey[]).filter((k) => autoOpen[k] && !fired[k]);
  if (due.length > 0) {
    const on = Object.fromEntries(due.map((k) => [k, true]));
    setFired((f) => ({ ...f, ...on }));
    setOpen((o) => ({ ...o, ...on }));
  }
  return {
    open,
    toggle: (key: PanelKey) => setOpen((o) => ({ ...o, [key]: !o[key] })),
    show: (key: PanelKey) => setOpen((o) => ({ ...o, [key]: true })),
  };
}

/** DOM id of a panel — shared by its toggle's `aria-controls` and the panel itself. */
export const panelId = (key: PanelKey) => `tailor-panel-${key}`;
