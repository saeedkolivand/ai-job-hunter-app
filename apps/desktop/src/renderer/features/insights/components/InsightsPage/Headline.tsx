import { useTranslation } from '@ajh/translations';
import { GlassCard } from '@ajh/ui';

import { groupLabel } from '../../lib/group-label';
import type { Headline as HeadlineData } from '../../lib/insights';
import type { RankedDimension } from '../../lib/takeaway';

/** The overall rate as one big number, with the widest-gap finding beside it. */
export function Headline({
  headline,
  takeaway,
}: {
  headline: HeadlineData;
  takeaway: RankedDimension | null;
}) {
  const { t, i18n } = useTranslation();
  const { counts, decided, rate } = headline;
  const label = (key: string) =>
    takeaway ? groupLabel(t, i18n.language, takeaway.dimension, key) : key;
  return (
    <GlassCard className="flex flex-wrap items-center gap-x-8 gap-y-4 p-5">
      <div className="space-y-1">
        {rate === null ? (
          <p className="text-sm text-foreground/85">{t('insights.headline.noRate')}</p>
        ) : (
          <>
            <p className="text-4xl font-semibold tabular-nums text-foreground/90">
              {t('insights.headline.value', { percent: Math.round(rate * 100) })}
            </p>
            <p className="text-sm text-foreground/80">{t('insights.headline.label')}</p>
          </>
        )}
        <p className="text-[12px] tabular-nums text-foreground/70">
          {t('insights.headline.counts', {
            positive: counts.positiveReply,
            decided,
            pending: counts.pending,
          })}
        </p>
      </div>
      {takeaway && (
        <div className="min-w-0 flex-1 basis-64 space-y-1">
          <p className="text-base font-semibold text-foreground/90">
            {takeaway.ratio !== null && takeaway.ratio >= 1.5
              ? t('insights.takeaway.ratio', {
                  best: label(takeaway.best.key),
                  ratio: Math.round(takeaway.ratio * 10) / 10,
                })
              : takeaway.worst.rate === 0
                ? t('insights.takeaway.zero', {
                    best: label(takeaway.best.key),
                    worst: label(takeaway.worst.key),
                  })
                : t('insights.takeaway.best', { best: label(takeaway.best.key) })}
          </p>
          <p className="text-sm text-foreground/75">
            {t('insights.takeaway.rates', {
              bestRate: Math.round(takeaway.best.rate * 100),
              worstRate: Math.round(takeaway.worst.rate * 100),
            })}
          </p>
        </div>
      )}
    </GlassCard>
  );
}
