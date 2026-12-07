import { Search } from 'lucide-react';

import { MAX_SEARCH_PAIRS, searchPairCount } from '@ajh/shared';
import { TEST_IDS } from '@ajh/test-ids';
import { useTranslation } from '@ajh/translations';
import { Button, cn } from '@ajh/ui';

import { SearchPairsNote } from '@/components/scrape/SearchPairsNote';

interface ScrapeFooterProps {
  scraping: boolean;
  scrapeOutcome: { ok: boolean; note?: string } | null;
  /** Titles that will be searched (committed chips plus any pending text). */
  titleCount: number;
  locationCount: number;
  /** Selected `auth === 'required'` boards that are not connected yet. */
  unconnectedRequired: string[];
  onStart: () => void;
  onCancel: () => void;
}

/** Footer — pinned; Start is always reachable without scrolling. */
export function ScrapeFooter({
  scraping,
  scrapeOutcome,
  titleCount,
  locationCount,
  unconnectedRequired,
  onStart,
  onCancel,
}: ScrapeFooterProps) {
  const { t } = useTranslation();
  const blockedByRequiredLogin = unconnectedRequired.length > 0;
  const queryEmpty = titleCount === 0;
  const capExceeded =
    searchPairCount(Array<null>(titleCount), Array<null>(locationCount)) > MAX_SEARCH_PAIRS;

  return (
    <div className="shrink-0 border-t border-[var(--border-clear)] px-5 py-3">
      <SearchPairsNote id="scrape-pairs-note" titles={titleCount} locations={locationCount} />
      {!scraping && blockedByRequiredLogin && (
        <p
          id="scrape-blocked-hint"
          aria-live="polite"
          className="mb-2 text-[11px] text-amber-400/70"
        >
          {t('jobs.needsLogin.blockedHint', {
            boards: unconnectedRequired
              .map((id) => t(`jobs.boards.${id}`, { defaultValue: id }))
              .join(', '),
          })}
        </p>
      )}
      <div className="flex items-center justify-end gap-2">
        {scraping ? (
          <Button variant="ghost" onClick={onCancel}>
            {t('jobs.cancel')}
          </Button>
        ) : (
          scrapeOutcome && (
            <span
              className={cn(
                'min-w-0 flex-1 truncate text-[11px]',
                scrapeOutcome.ok && !scrapeOutcome.note
                  ? 'text-emerald-400/70'
                  : 'text-amber-400/70'
              )}
            >
              {scrapeOutcome.ok
                ? (scrapeOutcome.note ?? t('jobs.done'))
                : (scrapeOutcome.note ?? t('jobs.failed'))}
            </span>
          )
        )}
        <Button
          variant="primary"
          onClick={onStart}
          disabled={scraping || queryEmpty || capExceeded || blockedByRequiredLogin}
          loading={scraping}
          aria-describedby={
            !scraping && blockedByRequiredLogin
              ? 'scrape-blocked-hint'
              : capExceeded
                ? 'scrape-pairs-note'
                : undefined
          }
          data-testid={TEST_IDS.jobs.scrapeStartButton}
          className="shrink-0 transition-all duration-150 ease-out"
        >
          {!scraping && <Search size={12} />}
          {scraping ? t('jobs.scraping') : t('jobs.startScrape')}
        </Button>
      </div>
    </div>
  );
}
