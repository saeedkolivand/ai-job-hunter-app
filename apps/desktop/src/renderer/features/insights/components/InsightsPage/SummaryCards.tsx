import { useTranslation } from '@ajh/translations';
import { GlassCard } from '@ajh/ui';

import { groupLabel } from '../../lib/group-label';
import type { RankedDimension } from '../../lib/takeaway';

/** Up to three more dimensions: best group's rate, and the other groups' rates. */
export function SummaryCards({ items }: { items: RankedDimension[] }) {
  const { t, i18n } = useTranslation();
  if (items.length === 0) return null;
  const pct = (rate: number) => Math.round(rate * 100);
  return (
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {items.map(({ dimension, groups, best }) => {
        const label = (key: string) => groupLabel(t, i18n.language, dimension, key);
        const others = groups
          .slice(1)
          .map((g) => t('insights.summary.headline', { label: label(g.key), percent: pct(g.rate) }))
          .join(' · ');
        return (
          <li key={dimension}>
            <GlassCard className="h-full space-y-1 p-5">
              <h2 className="text-[12px] text-foreground/70">
                {t(`insights.dimension.${dimension}`)}
              </h2>
              <p className="text-base font-semibold text-foreground/90">
                {t('insights.summary.headline', {
                  label: label(best.key),
                  percent: pct(best.rate),
                })}
              </p>
              <p className="text-[12px] text-foreground/70">
                {t('insights.summary.others', { others })}
              </p>
            </GlassCard>
          </li>
        );
      })}
    </ul>
  );
}
