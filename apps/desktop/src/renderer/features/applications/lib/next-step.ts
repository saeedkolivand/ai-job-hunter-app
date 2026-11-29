import type { Application } from '@ajh/shared';

export type NextStepKind =
  'tailor' | 'markApplied' | 'followUp' | 'setFollowUp' | 'prepare' | 'none';

export interface NextStep {
  kind: NextStepKind;
  /** `followUp` only: the date has already passed (vs. due today). */
  overdue: boolean;
}

function startOfDay(ms: number): number {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/**
 * The one action an Application page suggests first. Pure and derived on every
 * render — never stored (see CONTEXT.md "Next step"). `none` covers `offer`, every
 * closed status and `applied` with a follow-up still ahead.
 */
export function nextStep(
  app: Pick<Application, 'status' | 'nextActionAt'>,
  hasGeneration: boolean,
  now: number = Date.now()
): NextStep {
  const step = (kind: NextStepKind, overdue = false): NextStep => ({ kind, overdue });
  switch (app.status) {
    case 'saved':
      return step(hasGeneration ? 'markApplied' : 'tailor');
    case 'applied': {
      if (!app.nextActionAt) return step('setFollowUp');
      const today = startOfDay(now);
      // Due = today or earlier; overdue = the due DAY has passed (same rule as `nextActionLabel`).
      // Next local midnight by calendar date, not +24h: a DST day is 23 or 25 hours long.
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);
      return app.nextActionAt < tomorrow.getTime()
        ? step('followUp', app.nextActionAt < today)
        : step('none');
    }
    case 'screening':
    case 'interviewing':
      return step('prepare');
    default:
      return step('none');
  }
}
