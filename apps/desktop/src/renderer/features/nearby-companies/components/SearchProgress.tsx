import { useEffect, useState } from 'react';

import { TEST_IDS } from '@ajh/test-ids';
import { useTranslation } from '@ajh/translations';
import { ProgressBar } from '@ajh/ui';

/** Elapsed seconds after which the "still searching" message replaces the first one. */
export const SLOW_AFTER_S = 6;
/**
 * Elapsed seconds after which the backup-service message shows. Mirrors the
 * backend `TIMEOUT` in `commands/nearby_companies.rs` (Overpass -> Photon fallback).
 */
export const FALLBACK_AFTER_S = 45;

/** Eases towards 90% and never completes on its own. */
const progressFor = (elapsed: number) => 90 * (1 - Math.exp(-elapsed / 20));

export function SearchProgress({ place }: { place: string }) {
  const { t } = useTranslation();
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const text =
    elapsed >= FALLBACK_AFTER_S
      ? t('companies.progress.fallback')
      : elapsed >= SLOW_AFTER_S
        ? t('companies.progress.slow')
        : t('companies.progress.searching', { place });

  return (
    <div data-testid={TEST_IDS.companies.searchProgress} className="space-y-2">
      <ProgressBar value={progressFor(elapsed)} showLabel={false} />
      <div className="flex items-center justify-between gap-3 text-xs text-foreground/70">
        <p role="status" aria-live="polite">
          {text}
        </p>
        <span aria-hidden="true" className="tabular-nums">
          {t('companies.progress.elapsed', { seconds: elapsed })}
        </span>
      </div>
    </div>
  );
}
