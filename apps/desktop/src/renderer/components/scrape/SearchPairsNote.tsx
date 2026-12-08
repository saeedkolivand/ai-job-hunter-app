import { MAX_SEARCH_PAIRS, searchPairCount } from '@ajh/shared';
import { useTranslation } from '@ajh/translations';

interface SearchPairsNoteProps {
  titles: number;
  locations: number;
  /** Element id, so the submit control can `aria-describedby` the cap error. */
  id?: string;
}

/**
 * "N searches" line under the title/location fields: every title is searched in
 * every location (no location counts as one). Above `MAX_SEARCH_PAIRS` it turns
 * into an alert; callers also disable submit via the same `searchPairCount` check.
 */
export function SearchPairsNote({ titles, locations, id }: SearchPairsNoteProps) {
  const { t } = useTranslation();
  const count = searchPairCount(Array<null>(titles), Array<null>(locations));
  if (titles === 0) return null;
  if (count > MAX_SEARCH_PAIRS) {
    return (
      <p id={id} role="alert" className="mt-1.5 text-[11px] text-red-400">
        {t('common.searchCapExceeded', { titles, locations, count, max: MAX_SEARCH_PAIRS })}
      </p>
    );
  }
  // Only worth saying once there is more than one search to run.
  if (count < 2) return null;
  return (
    <p id={id} role="status" className="mt-1.5 text-[11px] text-foreground/55">
      {t('common.searchCount', { count })}
    </p>
  );
}
