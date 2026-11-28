import { useId } from 'react';

import type { InsightsSkillGaps } from '@ajh/shared';
import { useTranslation } from '@ajh/translations';
import { GlassCard } from '@ajh/ui';

/**
 * Keywords recurring in the ads of rejected or ghosted applications that the default
 * résumé lacks. The backend returns an empty list below its minimum sample, so the
 * states are decided from the report alone: no résumé, too few ads, no pattern, list.
 */
export function SkillGaps({ skillGaps }: { skillGaps: InsightsSkillGaps }) {
  const { t } = useTranslation();
  const headingId = useId();
  const { sample, resumeMissing, enoughData, gaps } = skillGaps;
  return (
    <GlassCard className="p-5">
      <section aria-labelledby={headingId} className="space-y-3">
        <h2 id={headingId} className="text-sm font-semibold text-foreground/85">
          {t('insights.skillGaps.title')}
        </h2>
        <p className="text-[12px] text-foreground/70">{t('insights.skillGaps.framing')}</p>
        {resumeMissing ? (
          <p className="text-[12px] text-foreground/80">{t('insights.skillGaps.noResume')}</p>
        ) : gaps.length > 0 ? (
          <ul className="space-y-2">
            {gaps.map((gap) => (
              <li
                key={gap.keyword}
                className="flex items-baseline justify-between gap-3 text-[13px]"
              >
                <span className="min-w-0 break-words font-medium text-foreground/85">
                  {gap.keyword}
                </span>
                <span className="shrink-0 text-[12px] text-foreground/70">
                  {t('insights.skillGaps.missingIn', { missing: gap.count, sample })}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[12px] text-foreground/80">
            {enoughData
              ? t('insights.skillGaps.none')
              : t('insights.skillGaps.notEnoughData', { sample })}
          </p>
        )}
      </section>
    </GlassCard>
  );
}
