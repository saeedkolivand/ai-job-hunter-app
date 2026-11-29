import type { Application } from '@ajh/shared';
import type { TFunction } from '@ajh/translations';

import type { NextStep } from '@/features/applications/lib/next-step';

import { formatEventDate } from './detail-format';

export interface NextStepCopy {
  title: string;
  reason: string;
  /** `null` when the step has no action (kind `none`). */
  actionLabel: string | null;
}

/** Localized title / one-line reason / action label for a {@link NextStep}. */
export function nextStepCopy(t: TFunction, step: NextStep, app: Application): NextStepCopy {
  switch (step.kind) {
    case 'tailor':
    case 'markApplied':
    case 'setFollowUp':
    case 'prepare':
      return {
        title: t(`applications.detail.nextStep.${step.kind}.title` as const),
        reason: t(`applications.detail.nextStep.${step.kind}.reason` as const),
        actionLabel: t(`applications.detail.nextStep.${step.kind}.action` as const),
      };
    case 'followUp':
      return {
        title: t('applications.detail.nextStep.followUp.title'),
        reason: t(
          step.overdue
            ? 'applications.detail.nextStep.followUp.reasonOverdue'
            : 'applications.detail.nextStep.followUp.reason'
        ),
        actionLabel: t('applications.detail.nextStep.followUp.action'),
      };
    case 'none': {
      const reason =
        app.status === 'applied' && app.nextActionAt
          ? t('applications.detail.nextStep.none.waiting', {
              date: formatEventDate(app.nextActionAt),
            })
          : app.status === 'offer'
            ? t('applications.detail.nextStep.none.offer')
            : app.status === 'ghosted'
              ? t('applications.detail.nextStep.none.ghosted')
              : t('applications.detail.nextStep.none.closed');
      return { title: t('applications.detail.nextStep.none.title'), reason, actionLabel: null };
    }
  }
}
