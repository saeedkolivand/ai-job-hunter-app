import type { TailorWizardState } from './tailor-state';

/**
 * The wizard values a Regenerate runs with: the run's own base résumé replaces whatever
 * résumé the form holds now (the form is re-seeded from the CURRENT pick on a fresh mount,
 * and a regenerate must repeat the run, not follow the pick). Untouched when the run had
 * no library résumé (pasted text) or that document is gone.
 */
export function regenerateValues(
  values: TailorWizardState,
  runBaseResumeId: string | undefined,
  knownDocIds: ReadonlySet<string>
): TailorWizardState {
  if (!runBaseResumeId || !knownDocIds.has(runBaseResumeId)) return values;
  return { ...values, resumeDocId: runBaseResumeId };
}
