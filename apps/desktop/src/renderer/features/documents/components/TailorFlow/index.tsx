import { AnimatePresence, motion } from 'motion/react';
import { type ReactNode, useState } from 'react';

import type { AiGenerationRecord, AutopilotFoundJob } from '@ajh/shared';
import { TEST_IDS } from '@ajh/test-ids';
import { transition } from '@ajh/ui';

import { useJobDescription } from '@/components/assistants';
import { useCanUseAI, useSelectedModel } from '@/components/ui/ModelSelector';

import { ConfiguringNotices } from './ConfiguringNotices';
import { GeneratingPanel } from './GeneratingPanel';
import type { TailorFlowPersistence } from './lib/tailor-persistence';
import { type TailorFlowStage, toRunState } from './lib/tailor-stage';
import type { TailorWizardState } from './lib/tailor-state';
import { ProjectsRestoredNotice } from './ProjectsRestoredNotice';
import { ResultsPanel } from './ResultsPanel';
import { TailorWizard } from './TailorWizard';
import { useJobAdSummary } from './useJobAdSummary';
import { useRegenerateValues } from './useRegenerateValues';
import { useLiveAnnouncement, useStageFocus } from './useStageEffects';
import { useTailorForm } from './useTailorForm';
import { useTailorPipeline } from './useTailorPipeline';
import { WeakAnalysisNotice } from './WeakAnalysisNotice';

const NOTICE_CLASS = 'mx-8 mb-4 shrink-0';

export type { TailorWizardState };
export type { TailorFlowPersistence };

export interface TailorFlowProps {
  job: AutopilotFoundJob;
  resumeText?: string;
  /** The saved résumé backing `resumeText`, unedited — see `tailor-state.ts`'s
   *  doc on `resumeDocId`. Undefined when the caller can't vouch that
   *  `resumeText` IS that document's text (a generated/one-shot seed). */
  resumeDocId?: string;
  board: string;
  /** Session key for the host's own bookkeeping (e.g. `autopilot:<jobUrl>`) —
   *  TailorFlow itself no longer keys any session state on it (the staged
   *  pipeline's own session lives in `persistence.runId`/`runJobId`), but
   *  callers still pass it for logging/future use. */
  contextId: string;
  /** Saved onto the AiGeneration record. */
  jobUrl: string;
  /**
   * Latest persisted generation for this job, if any — supplies the letter
   * text (and, on a cold entry with no reconnected run, the résumé text and
   * quality report too; see `useTailorPipeline`).
   */
  seedGeneration?: AiGenerationRecord;
  persistence: TailorFlowPersistence;
  /** The tracked Application id — used to persist the job summary onto the application record. */
  applicationId?: string;
  /** Persisted job summary from the application record (pre-seeds the summary panel). */
  initialSummary?: string;
  /**
   * Called whenever the user edits the job-ad textarea, in addition to the
   * internal `setJobDescOverride`. DocumentsTab uses this to debounce-persist
   * the edit back to `application.jobDescription` so other tabs (e.g. Interview
   * prep) can read the updated text without requiring a page reload.
   * Autopilot callers that don't pass this prop are unaffected.
   */
  onJobDescChange?: (text: string) => void;
}

/**
 * The extracted BODY of the tailoring flow — a derived stage machine
 * (configuring → generating → done) rendering the RHF wizard, the staged
 * quality pipeline's 4-step checklist, or the results panel. The host owns the
 * slim header and the persistence slice. The application-questions, referral and
 * outreach helpers live on the application detail page (Prepare / Reach out).
 *
 * Output lives in the staged run record + the job's aggregate document (see
 * `useTailorPipeline`), so the stage is derived, never stored here; the
 * wizard form + step + run-reconnect ids are persisted via the injected
 * `persistence` slice so configuring (and an in-flight run) survive a remount.
 */
export function TailorFlow({
  job,
  resumeText,
  resumeDocId,
  board,
  jobUrl,
  seedGeneration,
  persistence,
  applicationId,
  initialSummary,
  onJobDescChange,
}: TailorFlowProps) {
  const model = useSelectedModel();
  const { canUse, reason } = useCanUseAI();

  const step = persistence.wizardStep;
  const setStep = persistence.setWizardStep;
  // Sticky render-time template/ATS preference (single source of truth shared by
  // the preview and the export — see useTailorPipeline). Render-time only.

  const { methods, resumeId } = useTailorForm(persistence.wizardForm, resumeText, resumeDocId);

  // "Edit settings" forces the configuring stage even though output exists; cleared
  // when the next run starts (output is intentionally preserved underneath).
  const [forceConfiguring, setForceConfiguring] = useState(false);

  const { jobDesc, hasDesc, fetchingDesc, handleJobDescEdit } = useJobDescription(
    job,
    onJobDescChange
  );

  // The target that produced (or is producing) the output. Persisted form value
  // is the source of truth once a run starts; falls back to the live form value.
  // Declared HERE, above the hook, because the hook needs it too: it is what
  // decides which document the results panel opens on, including on a cold
  // remount where no `start()` call survives to have seeded it.
  const generatedTarget = persistence.wizardForm?.outputType ?? methods.getValues('outputType');

  const gen = useTailorPipeline({
    jobDesc,
    // The résumé the wizard tailors FROM — the quality panel's "Re-check" needs
    // it as validation context (RHF owns the live value; `start` passes its
    // own validated copy per run).
    sourceResume: methods.getValues('resume'),
    jobUrl,
    jobTitle: job.title,
    companyName: job.company,
    jobLocation: job.location,
    board,
    canUse,
    hasDesc,
    target: generatedTarget,
    templateId: persistence.templateId,
    atsMode: persistence.atsMode,
    accent: persistence.accent,
    letterLayoutId: persistence.letterLayoutId,
    latestGeneration: seedGeneration,
    initialRunId: persistence.runId,
    initialJobId: persistence.runJobId,
    onRunStarted: persistence.setRun,
  });

  // Lazy, résumé-independent AI summary of the job ad (shared by the wizard's
  // job-ad step and the results job-ad tab). Reuses the flow's detected meta.
  const jobAdSummary = useJobAdSummary({
    jobDesc,
    model,
    canUse,
    hasDesc,
    meta: gen.meta,
    applicationId,
    initialSummary,
  });

  // Persist the form snapshot to the host's store (mirrors CreationWizard).
  const persistForm = (values: TailorWizardState) => persistence.setWizardForm(values);

  const handleStep = (next: number) => {
    persistForm(methods.getValues());
    setStep(next);
  };

  // Persist the form, drop any "edit settings" override, and start a run. Shared
  // by the wizard's Generate (validated values) and the results Regenerate.
  const regenerate = useRegenerateValues(seedGeneration?.baseResumeId);
  // `request` may differ from the form `values` (a regenerate repeats the RUN's résumé):
  // the snapshot keeps what the editor shows, the request is what is sent.
  const startGeneration = (values: TailorWizardState, request: TailorWizardState = values) => {
    regenerate.noteRun(request);
    persistForm(values);
    setForceConfiguring(false);
    void gen.start(request);
  };

  // Stage derivation: in-flight FIRST, then output, else the wizard. "Edit
  // settings" overrides to configuring while leaving the existing output intact.
  const stage: TailorFlowStage = gen.busy
    ? 'generating'
    : gen.hasOutput && !forceConfiguring
      ? 'done'
      : 'configuring';

  const runState = toRunState(gen.state, gen.runs);

  const liveAnnouncement = useLiveAnnouncement({
    stage,
    error: gen.error,
    state: gen.state,
    runState,
  });
  const stageBodyRef = useStageFocus(stage);

  const stageRegistry: Record<TailorFlowStage, () => ReactNode> = {
    configuring: () => (
      <TailorWizard
        methods={methods}
        step={step}
        setStep={handleStep}
        jobDesc={jobDesc}
        onJobDescChange={handleJobDescEdit}
        hasDesc={hasDesc}
        fetchingDesc={fetchingDesc}
        jobUrl={job.url}
        resumeId={resumeId}
        canUse={canUse}
        reason={reason}
        onGenerate={startGeneration}
        jobAdSummary={jobAdSummary}
      />
    ),
    generating: () => (
      <GeneratingPanel
        currentStep={gen.currentStep}
        stageLabel={gen.stageLabel}
        runStartedAt={gen.runStartedAt}
        thinking={gen.thinking}
        // Whichever document is currently streaming: the letter stage's own
        // buffer once it has content, the résumé's before/otherwise. Nothing
        // streams past it (validate/repair/humanize make no visible calls),
        // so this is the right live text for every later step too.
        output={gen.letterDraft || gen.draft}
        // `letterDraft` alone is not enough: a cover-only run skips the
        // `draft` stage entirely, so there is no résumé stream to precede the
        // letter's first token and the pane spent the whole analyze → strategy
        // warm-up labelled "Resume".
        streamingTarget={gen.letterDraft || generatedTarget === 'cover' ? 'cover' : 'resume'}
        onCancel={gen.cancel}
      />
    ),
    done: () => (
      <ResultsPanel
        target={generatedTarget}
        hasResume={!!gen.resumeOut}
        jobDesc={jobDesc}
        onJobDescChange={handleJobDescEdit}
        hasDesc={hasDesc}
        fetchingDesc={fetchingDesc}
        jobUrl={job.url}
        resumeId={resumeId}
        jobAdSummary={jobAdSummary}
        activeOut={gen.activeOut}
        setActiveOut={gen.setActiveOut}
        templateId={persistence.templateId}
        atsMode={persistence.atsMode}
        accent={persistence.accent}
        letterLayoutId={persistence.letterLayoutId}
        market={gen.market}
        onTemplateChange={persistence.setTemplateId}
        onAtsModeChange={persistence.setAtsMode}
        onAccentChange={persistence.setAccent}
        onLetterLayoutChange={persistence.setLetterLayoutId}
        output={gen.output}
        onEdit={gen.editActiveOutput}
        meta={gen.meta}
        report={gen.report}
        pipelineReview={gen.pipelineReview}
        openClaims={gen.openClaimsTotal}
        onRecheck={gen.recheck}
        rechecking={gen.rechecking}
        copied={gen.copied}
        onCopy={() => void gen.copy()}
        exportOpen={gen.exportOpen}
        setExportOpen={gen.setExportOpen}
        onExport={(fmt) => void gen.exportAs(fmt)}
        atsViewPath={gen.atsViewPath}
        runState={runState}
        weakAnalysis={gen.weakAnalysis}
        projectsRestored={gen.projectsRestored}
        // No live/reconnected session — a cold redisplay from `latestGeneration`,
        // so there is no interactive fix/resolve UI wired for it (see
        // `pipelineReview`'s `runId` gate). Tells the needsReview hint to say
        // so honestly instead of pointing at controls that don't exist here.
        cold={gen.state === 'idle'}
        error={gen.error}
        stoppedReason={gen.stoppedReason}
        runs={gen.runs}
        onRegenerate={() => {
          const values = methods.getValues();
          startGeneration(values, regenerate.forRegenerate(values));
        }}
        onEditSettings={() => setForceConfiguring(true)}
      />
    ),
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* CR-7: persistently-mounted announcer — see the doc comment on
          `liveAnnouncement` above for why this exists alongside the visual
          banners' own `role="status"` rather than instead of them. */}
      <span
        data-testid={TEST_IDS.documents.liveAnnouncer}
        role="status"
        aria-live="polite"
        className="sr-only"
      >
        {liveAnnouncement}
      </span>

      {/* Once the run is done these two fold into ResultsPanel's Review panel. */}
      {gen.weakAnalysis && stage === 'generating' && (
        <WeakAnalysisNotice className={NOTICE_CLASS} />
      )}
      {gen.projectsRestored && stage === 'generating' && (
        <ProjectsRestoredNotice className={NOTICE_CLASS} />
      )}

      {/* Stage body */}
      <div className="min-h-0 flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={stage}
            ref={stageBodyRef}
            tabIndex={-1}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={transition.fast}
            className="h-full outline-none"
          >
            {stageRegistry[stage]()}
          </motion.div>
        </AnimatePresence>
      </div>

      {stage === 'configuring' && (
        <ConfiguringNotices
          error={gen.error}
          cancelled={gen.state === 'cancelled'}
          failed={gen.state === 'error'}
          stoppedReason={gen.stoppedReason}
        />
      )}
    </div>
  );
}
