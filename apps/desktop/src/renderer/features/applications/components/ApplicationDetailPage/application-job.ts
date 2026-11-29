import type { AiGenerationRecord, Application, AutopilotFoundJob } from '@ajh/shared';

import { useJobDescription } from '@/features/documents/components/TailorFlow/useJobDescription';
import { useDefaultResumeId } from '@/hooks/useDefaultResumeId';
import { useActiveModelCapabilities, useDocumentText } from '@/services';
import { useSessionStore } from '@/store/session-store';

/** The application as the job shape the tailor assistants (and their modals) take. */
export function toFoundJob(application: Application): AutopilotFoundJob {
  return {
    title: application.title,
    company: application.company,
    url: application.jobUrl,
    location: undefined,
    description: application.jobDescription || undefined,
    foundAt: application.createdAt,
    salaryMin: application.salaryMin,
    salaryMax: application.salaryMax,
    salaryCurrency: application.salaryCurrency,
  };
}

/**
 * The résumé the Documents tab seeds `TailorFlow` with: the autopilot one-shot seed, then
 * the default résumé's text, then the latest generation's output. ONE resolver for the
 * Documents tab and for the assistants that now live outside it.
 */
export function resolveSeedResume(
  applySeed: string | null | undefined,
  defaultResumeText: string | undefined,
  generations: AiGenerationRecord[]
): string {
  return (applySeed ?? '') || (defaultResumeText ?? '') || (generations[0]?.resumeText ?? '');
}

/**
 * What `TailorFlow` fed its Questions / Referral / Outreach helpers, derived without the
 * flow mounted: the wizard's own résumé snapshot when this application has one (where
 * `TailorFlow` read the live form), else the seed order above; the job description through
 * the same `useJobDescription` URL upgrade; and the "search company" choice — the saved
 * form's, else the active model's capability default.
 */
export function useDetailAssistantInputs(
  application: Application,
  generations: AiGenerationRecord[]
) {
  const apply = useSessionStore((s) => s.applicationApply);
  const resumeQuery = useDocumentText(useDefaultResumeId());
  const caps = useActiveModelCapabilities();
  const job = toFoundJob(application);
  const { jobDesc: tailorDesc } = useJobDescription(job, undefined);

  const form = apply.applyForId === application.id ? apply.applyWizardForm : null;
  const resume =
    form?.resume || resolveSeedResume(apply.applySeedResume, resumeQuery.data, generations);
  // `TailorFlow` never fell back to the generation's job ad; a posting we could not read
  // is the only case where this differs (and the helpers then still have something).
  const jobDesc = tailorDesc || (generations[0]?.jobAd ?? '').trim();
  const researchCompany = form?.researchCompany ?? caps.data?.supportsWebSearch ?? false;

  return { job, resume, jobDesc, hasDesc: jobDesc.length > 0, researchCompany };
}
