import { useTranslation } from '@ajh/translations';
import { Button, GlassCard } from '@ajh/ui';

import type { NextStepCopy } from './next-step-copy';

/** The Overview lead card: what to do next, why, and (when there is one) the action. */
export function NextStepCard({ copy, onAction }: { copy: NextStepCopy; onAction: () => void }) {
  const { t } = useTranslation();
  return (
    <GlassCard className="space-y-2" aria-labelledby="appdetail-next-step-title">
      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-foreground/60">
        {t('applications.detail.nextStep.label')}
      </p>
      <h2 id="appdetail-next-step-title" className="text-xl font-semibold text-foreground/90">
        {copy.title}
      </h2>
      <p className="text-base text-foreground/75">{copy.reason}</p>
      {copy.actionLabel && (
        <div className="pt-2">
          <Button variant="primary" onClick={onAction}>
            {copy.actionLabel}
          </Button>
        </div>
      )}
    </GlassCard>
  );
}
