// Strip order (left→right); the first entry is also the default landing tab.
export const DETAIL_TABS = ['overview', 'documents', 'prepare', 'reach'] as const;
export type DetailTab = (typeof DETAIL_TABS)[number];

/** Pre-restructure `?tab=` values (deep links, notifications, menu navigation) → their new home. */
const LEGACY_TABS = new Map<string, DetailTab>([
  ['email', 'reach'],
  ['interview', 'prepare'],
  ['brief', 'prepare'],
  ['timeline', 'overview'],
]);

/** Map a raw `?tab=` value to a current tab; unknown/absent → `undefined` (the page defaults to Overview). */
export function normalizeDetailTab(raw: unknown): DetailTab | undefined {
  if (typeof raw !== 'string') return undefined;
  if ((DETAIL_TABS as readonly string[]).includes(raw)) return raw as DetailTab;
  return LEGACY_TABS.get(raw);
}
