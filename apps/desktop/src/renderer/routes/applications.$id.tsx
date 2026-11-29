import { createFileRoute } from '@tanstack/react-router';

import { ApplicationDetailPage } from '@/features/applications/components/ApplicationDetailPage';
import { type DetailTab, normalizeDetailTab } from '@/features/applications/lib/detail-tabs';

export { DETAIL_TABS, type DetailTab } from '@/features/applications/lib/detail-tabs';

/** Closed set of origins the Back button can return to (deep-links omit it). */
const FROMS = ['jobs', 'autopilot', 'applications'] as const;

export const Route = createFileRoute('/applications/$id')({
  // `?tab=<overview|documents|prepare|reach>` keeps the active detail tab in the URL so
  // it survives reloads / back-forward and is deep-linkable. Legacy values
  // (email/interview/brief/timeline) are mapped once here (see `normalizeDetailTab`);
  // unknown values fall back to the default (Overview). Optional so plain navigations
  // (e.g. opening a row) need not supply it.
  // `?from=<jobs|autopilot|applications>` records where this detail was opened from
  // so the Back button returns to that origin with an origin-aware label. Unknown /
  // absent values fall back to the Applications list (deep-links / notifications).
  validateSearch: (
    s: Record<string, unknown>
  ): { tab?: DetailTab; from?: 'jobs' | 'autopilot' | 'applications' } => ({
    tab: normalizeDetailTab(s.tab),
    from: FROMS.includes(s.from as (typeof FROMS)[number])
      ? (s.from as (typeof FROMS)[number])
      : undefined,
  }),
  component: ApplicationDetailPage,
});
