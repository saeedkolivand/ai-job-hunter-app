import { useState } from 'react';

import type { MissingMetric } from '@ajh/shared/ipc';
import { useTranslation } from '@ajh/translations';
import { cn } from '@ajh/ui';

import type { QualityReport } from '@/lib/generate';

import { MissingMetricRow } from './MissingMetricRow';

/**
 * Bullets of the generated résumé that state no number. Each answer is saved as an
 * achievement fact (per role); the résumé itself is never edited here — the user
 * regenerates to use the facts. Renders nothing for an empty list.
 */
export function MissingMetricsCard({
  report,
  docKind,
  className,
}: {
  report: QualityReport | null | undefined;
  docKind: 'resume' | 'coverLetter';
  className?: string;
}) {
  // Résumé items only. Kept mounted (hidden) on the cover tab so typed answers survive a tab
  // switch; keyed by the report so a new generation starts with fresh rows.
  const items = report?.resume?.report.missingMetrics ?? [];
  return (
    <Card
      key={report?.generatedAt}
      items={items}
      hidden={docKind !== 'resume'}
      className={className}
    />
  );
}

function Card({
  items,
  hidden,
  className,
}: {
  items: MissingMetric[];
  hidden: boolean;
  className?: string;
}) {
  const { t } = useTranslation();
  const [savedCount, setSavedCount] = useState(0);
  if (items.length === 0) return null;

  return (
    <section
      hidden={hidden}
      aria-label={t('aiGenerate.missingMetrics.title')}
      className={cn(
        'max-h-72 shrink-0 space-y-2 overflow-y-auto rounded-lg border border-[var(--border-clear)] bg-card/50 p-3',
        className
      )}
    >
      <h3 className="text-xs font-semibold text-foreground/85">
        {t('aiGenerate.missingMetrics.title')}
      </h3>
      <p className="text-[11px] text-foreground/55">{t('aiGenerate.missingMetrics.intro')}</p>
      <ul className="space-y-2">
        {items.map((item, i) => (
          <MissingMetricRow
            key={`${item.roleLine}-${item.bullet}-${i}`}
            item={item}
            onSaved={() => setSavedCount((n) => n + 1)}
          />
        ))}
      </ul>
      <p role="status" className="text-[11px] font-medium text-brand empty:hidden">
        {savedCount > 0 ? t('aiGenerate.missingMetrics.regenerateHint') : ''}
      </p>
    </section>
  );
}
