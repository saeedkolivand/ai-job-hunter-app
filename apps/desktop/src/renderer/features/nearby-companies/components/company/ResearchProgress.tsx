import { useEffect, useState } from 'react';

import { TEST_IDS } from '@ajh/test-ids';
import { useTranslation } from '@ajh/translations';
import { ProgressBar } from '@ajh/ui';

/** Eases towards 90% and never completes on its own (the run is one request without events). */
const progressFor = (elapsed: number) => 90 * (1 - Math.exp(-elapsed / 30));

/** Shown while a research run is in flight. The run itself lives in the mutation cache, not here. */
export function ResearchProgress() {
  const { t } = useTranslation();
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div data-testid={TEST_IDS.companies.researchProgress} className="space-y-2">
      <ProgressBar value={progressFor(elapsed)} showLabel={false} />
      <div className="flex items-center justify-between gap-3 text-xs text-foreground/70">
        <p role="status" aria-live="polite">
          {t('companies.company.running')}
        </p>
        <span aria-hidden="true" className="tabular-nums">
          {t('companies.progress.elapsed', { seconds: elapsed })}
        </span>
      </div>
    </div>
  );
}
