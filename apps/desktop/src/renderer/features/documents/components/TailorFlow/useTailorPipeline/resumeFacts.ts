import type { ResumePipelineRunRequest } from '@ajh/shared/schemas';

import { usePreferencesStore } from '@/store/preferences-store';

/**
 * The applicant facts a résumé run may state in its summary's closing line,
 * read at run time, plus the remembered page target. Only these three facts: salary, notice period and remote
 * preference never reach a résumé.
 */
export function resumeApplicantFacts(): Pick<
  ResumePipelineRunRequest,
  'workAuthorization' | 'earliestStart' | 'softSkills' | 'pageTarget'
> {
  const { applicant, pageTarget } = usePreferencesStore.getState();
  return {
    workAuthorization: applicant?.workAuthorization,
    earliestStart: applicant?.earliestStartDate,
    softSkills: applicant?.softSkills,
    pageTarget,
  };
}
