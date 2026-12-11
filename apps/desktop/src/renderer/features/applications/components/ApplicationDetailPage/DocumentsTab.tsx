import { useEffect, useRef } from 'react';

import type { AiGenerationRecord, Application } from '@ajh/shared';
import { CardSkeleton } from '@ajh/ui';

import { TailorFlow, type TailorFlowPersistence } from '@/features/documents/components/TailorFlow';
import type { RawDoc } from '@/lib/doc-record';
import { useDocuments, useDocumentText, useUpdateApplication } from '@/services';
import { useSessionStore } from '@/store/session-store';

import { resolveSeedResume, toFoundJob, useSeedResume } from './application-job';

interface DocumentsTabProps {
  application: Application;
  matchingGenerations: AiGenerationRecord[];
}

/**
 * Documents tab — a full-height host for the shared {@link TailorFlow} generator
 * seeded with the user's default résumé, mirroring the autopilot apply flow.
 * Wizard / template / ATS persistence lives on the `applicationApply` session
 * slice (this surface owns it). The Questions / Referral / Outreach helpers live on the
 * Prepare and Reach out tabs.
 */
export function DocumentsTab({ application, matchingGenerations }: DocumentsTabProps) {
  const applicationApply = useSessionStore((s) => s.applicationApply);
  const setApplicationApply = useSessionStore((s) => s.setApplicationApply);
  const updateApplication = useUpdateApplication();

  // Debounce-persist job-ad edits from TailorFlow back to application.jobDescription
  // so the Interview prep tab (and BriefTab) can read the updated text without
  // navigating away and back. 600ms debounce avoids a mutation per keystroke.
  // Refs keep the unmount flush free of stale-closure issues (no dep on application/mutate).
  // The id is captured together with the text at schedule time so a reuse of this
  // component instance for a different application (before the timer fires) cannot
  // flush A's text onto B's id.
  const jdPersistTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingJd = useRef<{ id: string; text: string } | null>(null);
  const mutateRef = useRef(updateApplication.mutate);
  mutateRef.current = updateApplication.mutate;

  const flushJd = () => {
    if (jdPersistTimer.current !== null) {
      clearTimeout(jdPersistTimer.current);
      jdPersistTimer.current = null;
    }
    if (pendingJd.current !== null) {
      mutateRef.current({ id: pendingJd.current.id, jobDescription: pendingJd.current.text });
      pendingJd.current = null;
    }
  };

  const handleJobDescChange = (text: string) => {
    pendingJd.current = { id: application.id, text };
    if (jdPersistTimer.current !== null) clearTimeout(jdPersistTimer.current);
    jdPersistTimer.current = setTimeout(flushJd, 600);
  };

  // Flush any pending edit on unmount instead of discarding it — this prevents
  // the edit from being lost when the user switches tabs before the 600ms fires.
  // All state accessed here is via refs so the empty-dep array is correct: the
  // cleanup reads the live ref values at the time it runs, not stale captures.
  const flushJdRef = useRef(flushJd);
  flushJdRef.current = flushJd;
  useEffect(
    () => () => {
      flushJdRef.current();
    },
    []
  );

  // Seed the résumé text ONCE at mount — wait for BOTH the documents list (which
  // resolves the seed résumé id) and that résumé text so the one-shot
  // wizard seed is present before TailorFlow mounts. The seed id reads
  // `useDocuments` internally; while that list (or the job's pick) loads it is
  // `null`/unsettled, so we must gate on both or TailorFlow seeds empty and locks it in.
  const docsQuery = useDocuments();
  const seed = useSeedResume(application);
  const resumeQuery = useDocumentText(seed.id);

  // Gate only the FIRST hydration of this application. A later pick change (the wizard's
  // résumé step writes the sticky pick, which re-resolves `seed.id` and may load uncached
  // text) must not unmount the live form: a remount would restore the old persisted snapshot.
  const hydratedFor = useRef<string | null>(null);
  const loading = docsQuery.isLoading || seed.pending || (!!seed.id && resumeQuery.isLoading);
  if (!loading) hydratedFor.current = application.id;

  if (loading && hydratedFor.current !== application.id) {
    return (
      <div className="h-full overflow-y-auto px-6 py-5">
        <CardSkeleton />
      </div>
    );
  }

  // Prefer the autopilot one-shot seed (deep-link from Apply), then the seed
  // library résumé (sticky pick → recorded base → best fit → default), then the
  // most recent matching generation.
  const seedResumeText = resolveSeedResume(
    applicationApply.applySeedResume,
    resumeQuery.data,
    matchingGenerations
  );

  // Seed the id ONLY when the seeded text IS the seed résumé's text — the
  // autopilot one-shot and a previous generation's output have no saved-document
  // backing, and an id that doesn't match the visible text is the exact drift
  // `useResumeInput`'s `selectDoc` contract exists to prevent.
  const seedResumeDocId =
    seedResumeText && seedResumeText === resumeQuery.data ? (seed.id ?? undefined) : undefined;

  // Generation-store session key. Empty job URLs (`z.string().default('')`) would
  // collide for every URL-less application, bleeding one application's live
  // tailoring session into another — so key those by the stable application id.
  // Real URLs keep the `autopilot:` key so the live session is shared across the
  // autopilot apply surface and this detail tab.
  const contextId =
    application.jobUrl.trim() === '' ? `app:${application.id}` : `autopilot:${application.jobUrl}`;

  const job = toFoundJob(application);

  // Self-describing read: only trust `applyRun` when it was written FOR this
  // application. Evaluated at render time (not in an effect), so it's correct
  // on the very first render even when this tab mounts (default tab) before
  // the parent's applyForId-reset effect has had a chance to run — see
  // `ApplicationApplySlice.applyRun`'s doc comment for the full hazard.
  const applyRun =
    applicationApply.applyRun?.forId === application.id ? applicationApply.applyRun : null;

  // A persisted `resumeDocId` can outlive the document it points at: advance a
  // wizard step (which snapshots the form into the memory-only
  // `applyWizardForm`), delete that résumé on the Documents page, come back.
  // `resume_source` is ID-WINS with NO fallback — `resolve_resume` answers
  // `resume not found: <id>` and never consults `resumeText`, which
  // `useTailorPipeline` has already blanked precisely BECAUSE an id was set. So
  // a stale id fails the whole run with an opaque id echo while the résumé text
  // sits visible on screen. Drop the id and let the run use that text; this is
  // the one place that holds both the persisted form and the live document
  // list, so it is the only place that can tell.
  const persistedWizardForm = applicationApply.applyWizardForm;
  // `useDocuments` is TYPED as `DocumentRecord[]` (`id`) but the backend really
  // returns `_id` — `useDefaultResume` casts through `RawDoc` for exactly this
  // reason, and the seed id (what we compare against) is a `_id`. Reading
  // `.id` here would typecheck and be `undefined` at runtime, quietly stripping
  // EVERY persisted id instead of only stale ones.
  const rawDocs = (docsQuery.data ?? []) as unknown as RawDoc[];
  const knownDocIds = new Set(rawDocs.map((d) => d._id));
  const wizardForm =
    persistedWizardForm?.resumeDocId && !knownDocIds.has(persistedWizardForm.resumeDocId)
      ? { ...persistedWizardForm, resumeDocId: undefined }
      : persistedWizardForm;

  const persistence: TailorFlowPersistence = {
    wizardStep: applicationApply.applyWizardStep,
    wizardForm,
    templateId: applicationApply.applyTemplateId,
    atsMode: applicationApply.applyAtsMode,
    accent: applicationApply.applyAccent,
    letterLayoutId: applicationApply.applyLetterLayoutId,
    runId: applyRun?.runId ?? null,
    runJobId: applyRun?.jobId ?? null,
    setWizardStep: (v) => setApplicationApply({ applyWizardStep: v }),
    setWizardForm: (v) => setApplicationApply({ applyWizardForm: v }),
    setTemplateId: (v) => setApplicationApply({ applyTemplateId: v }),
    setAtsMode: (v) => setApplicationApply({ applyAtsMode: v }),
    setAccent: (v) => setApplicationApply({ applyAccent: v }),
    setLetterLayoutId: (v) => setApplicationApply({ applyLetterLayoutId: v }),
    setRun: (ids) =>
      setApplicationApply({
        applyRun: ids ? { forId: application.id, runId: ids.runId, jobId: ids.jobId } : null,
      }),
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Shared tailoring body — full-height, matching the autopilot apply flow */}
      <div className="min-h-0 flex-1">
        <TailorFlow
          job={job}
          resumeText={seedResumeText}
          resumeDocId={seedResumeDocId}
          board={application.board ?? ''}
          contextId={contextId}
          jobUrl={application.jobUrl}
          seedGeneration={matchingGenerations[0]}
          persistence={persistence}
          applicationId={application.id}
          initialSummary={application.jobSummary ?? undefined}
          onJobDescChange={handleJobDescChange}
        />
      </div>
    </div>
  );
}
