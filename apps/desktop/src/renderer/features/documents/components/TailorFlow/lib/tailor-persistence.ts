import type { LetterLayoutId, TemplateId } from '@/lib/generate';

import type { TailorWizardState } from './tailor-state';

/**
 * Wizard / template / ATS persistence is INJECTED by the host so each surface
 * (autopilot apply, application detail) owns its own store slice. The flow stays
 * stateless about WHERE these values live.
 */
export interface TailorFlowPersistence {
  wizardStep: number;
  wizardForm: TailorWizardState | null;
  templateId: TemplateId;
  atsMode: boolean;
  /** Per-export document accent (6-hex); undefined = template palette. */
  accent?: string;
  /** Per-export cover-letter layout; undefined → the backend renders classic. */
  letterLayoutId?: LetterLayoutId;
  /** The staged run this session started/reconnected to — reconnect target
   *  for `useTailorPipeline`, survives navigating away and back. */
  runId: string | null;
  runJobId: string | null;
  setWizardStep: (v: number) => void;
  setWizardForm: (v: TailorWizardState) => void;
  setTemplateId: (v: TemplateId) => void;
  setAtsMode: (v: boolean) => void;
  setAccent: (v: string | undefined) => void;
  setLetterLayoutId: (v: LetterLayoutId) => void;
  /** Persists (or clears, with `null`) the reconnect target as ONE atomic
   *  write — a single host-store update instead of two, so a host that
   *  keys the write on the ids together (see `ApplicationApplySlice.applyRun`)
   *  never observes a run/job id pair from two different applications. */
  setRun: (ids: { runId: string; jobId: string } | null) => void;
}
