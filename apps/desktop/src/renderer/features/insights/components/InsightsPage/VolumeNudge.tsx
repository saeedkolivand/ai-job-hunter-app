import { Info } from 'lucide-react';

import type { InsightsVolumeNudge } from '@ajh/shared';
import { useTranslation } from '@ajh/translations';

import { Disclosure } from './Disclosure';

/**
 * Calm heads-up about application volume: one line, details behind a toggle. Plain
 * content, not a live region (it is inserted already filled). Not dismissable,
 * nothing persisted, never blocks anything.
 */
export function VolumeNudge({ nudge }: { nudge: InsightsVolumeNudge }) {
  const { t } = useTranslation();
  const untailored = nudge.triggers.includes('untailored');
  const counts = {
    applications: nudge.applications,
    hours: nudge.windowHours,
    untailored: nudge.untailored,
  };
  const line = t(untailored ? 'insights.nudge.lineUntailored' : 'insights.nudge.line', counts);
  return (
    <section
      aria-label={line}
      className="space-y-1 rounded-xl border border-[var(--border-clear)] bg-brand/5 px-4 py-3"
    >
      <p className="flex items-center gap-2 text-sm font-medium text-foreground/85">
        <Info size={16} aria-hidden="true" className="shrink-0 text-brand-soft" />
        {line}
      </p>
      <Disclosure label={t('insights.nudge.why')}>
        <div className="space-y-1 text-[12px] text-foreground/70">
          {untailored && (
            <p>
              {t('insights.nudge.untailored', {
                untailored: nudge.untailored,
                applications: nudge.applications,
              })}
            </p>
          )}
          {nudge.triggers.includes('nearCopyLetters') && (
            <p>
              {t('insights.nudge.nearCopy', {
                nearCopy: nudge.nearCopyLetters,
                letters: nudge.letters,
              })}
            </p>
          )}
          <p className="pt-1 text-[13px] text-foreground/85">{t('insights.nudge.advice')}</p>
        </div>
      </Disclosure>
    </section>
  );
}
