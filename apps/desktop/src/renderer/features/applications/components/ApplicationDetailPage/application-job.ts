import type { AiGenerationRecord, Application, AutopilotFoundJob } from '@ajh/shared';

import { useJobDescription } from '@/components/assistants';
import { useDefaultResumeId } from '@/hooks/useDefaultResumeId';
import { toRawDocs } from '@/lib/doc-record';
import {
  useActiveModelCapabilities,
  useDocuments,
  useDocumentText,
  useJobResumePick,
} from '@/services';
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
 * Which library résumé seeds tailoring for a job with a URL: the job's sticky pick, else
 * the application's recorded base résumé, else the best fit carried from the Jobs page,
 * else the default résumé. Each candidate counts only while it is still a saved document.
 */
export function resolveSeedResumeId(o: {
  pick?: string | null;
  baseResumeId?: string | null;
  bestFitId?: string | null;
  defaultId?: string | null;
  knownIds: ReadonlySet<string>;
}): string | null {
  const first = [o.pick, o.baseResumeId, o.bestFitId].find((id) => id && o.knownIds.has(id));
  return first ?? o.defaultId ?? null;
}

/**
 * {@link resolveSeedResumeId} wired to live data. A job without a URL has no pick, base
 * or best fit to honour, so it seeds from the default résumé alone. `pending` is true
 * while the document list or the pick is still loading — callers that seed once at mount must wait for it.
 */
export function useSeedResume(application: Application): { id: string | null; pending: boolean } {
  const defaultId = useDefaultResumeId();
  const docs = useDocuments();
  const hasUrl = application.jobUrl.trim() !== '';
  const pick = useJobResumePick(hasUrl ? application.jobUrl : undefined);
  const apply = useSessionStore((s) => s.applicationApply);
  const knownIds = new Set(toRawDocs(docs.data).map((d) => d._id));
  const id = resolveSeedResumeId({
    pick: hasUrl ? pick.data : null,
    baseResumeId: hasUrl ? application.baseResumeId : null,
    bestFitId: hasUrl && apply.applyForId === application.id ? apply.applySeedResumeId : null,
    defaultId,
    knownIds,
  });
  return { id, pending: docs.isLoading || pick.isLoading };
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
  const seed = useSeedResume(application);
  const resumeQuery = useDocumentText(seed.id);
  const caps = useActiveModelCapabilities();
  const job = toFoundJob(application);
  const { jobDesc: tailorDesc } = useJobDescription(job, undefined);

  const form = apply.applyForId === application.id ? apply.applyWizardForm : null;
  // While the sticky pick / its text still load, the résumé is unknown: hand the helpers
  // '' (their Generate gates on non-empty text) rather than the default's, unless a form or
  // pasted seed already supplies it.
  const supplied = !!(form?.resume || apply.applySeedResume);
  const resumeReady = supplied || !(seed.pending || (!!seed.id && resumeQuery.isLoading));
  const resume = !resumeReady
    ? ''
    : form?.resume || resolveSeedResume(apply.applySeedResume, resumeQuery.data, generations);
  // `TailorFlow` never fell back to the generation's job ad; a posting we could not read
  // is the only case where this differs (and the helpers then still have something).
  const jobDesc = tailorDesc || (generations[0]?.jobAd ?? '').trim();
  const researchCompany = form?.researchCompany ?? caps.data?.supportsWebSearch ?? false;

  return { job, resume, resumeReady, jobDesc, hasDesc: jobDesc.length > 0, researchCompany };
}
