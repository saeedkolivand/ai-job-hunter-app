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
  // Résumé only; keyed by the report so a new generation starts with fresh rows.
  const items = docKind === 'resume' ? (report?.resume?.report.missingMetrics ?? []) : [];
  return <Card key={report?.generatedAt} items={items} className={className} />;
}

function Card({ items, className }: { items: MissingMetric[]; className?: string }) {
  const { t } = useTranslation();
  const [savedCount, setSavedCount] = useState(0);
  if (items.length === 0) return null;

  return (
    <section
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
      {savedCount > 0 && (
        <p role="status" className="text-[11px] font-medium text-brand">
          {t('aiGenerate.missingMetrics.regenerateHint')}
        </p>
      )}
    </section>
  );
}
