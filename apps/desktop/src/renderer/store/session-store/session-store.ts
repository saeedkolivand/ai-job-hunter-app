import { create } from 'zustand';

import type { InterviewAnswers } from '@ajh/prompts/builder';
import type { BoardScrapeSummary, HybridSearchResult, WorkTypeOption } from '@ajh/shared';

import type { WizardState } from '@/features/autopilot/types';
import type { TailorWizardState } from '@/features/documents/components/TailorFlow/lib/tailor-state';
import {
  makeScrapeFormDefaults,
  type ScrapeFormState,
  type ScrapeOutcome,
} from '@/features/jobs/types';
import type {
  EmphasisId,
  GenerationMeta,
  GenerationMode,
  LetterLayoutId,
  QualityReport,
  TemplateId,
} from '@/lib/generate';
import type { PostingsSearchState } from '@/lib/machines/postings-search.machine';
import type { AnalysisMode, AnalysisResult } from '@/lib/resume-ai';

// Per-route state shapes

type AIGenerateStage = 'idle' | 'extracting' | 'configuring' | 'generating' | 'done';
type AIGenerateTarget = 'resume' | 'cover' | 'both';

interface AIGenerateSlice {
  resume: string;
  jobAd: string;
  /**
   * URL-import provenance (ADR-031): set when the job ad came from a URL import,
   * cleared on any manual edit/paste-over. Persisted into
   * `AiGenerationSaveRequest.jobUrl`/`board` so URL-imported generations join
   * applied-detection + cluster provenance. Absent for pasted/uploaded text.
   */
  jobUrl?: string;
  board?: string;
  /**
   * Id of the `ai_generations` record saved for the CURRENT output; export records
   * its template on it. Set after the save resolves, cleared when a run starts and
   * on reset — never derived from `jobUrl`, which a later import can change.
   */
  generationId?: string;
  stage: AIGenerateStage;
  meta: GenerationMeta | null;
  mode: GenerationMode;
  emphasis: EmphasisId[];
  target: AIGenerateTarget;
  templateId: TemplateId;
  atsMode: boolean;
  /** Per-export document accent (6-hex `#RRGGBB`); undefined = template palette. */
  accent?: string;
  /** Per-export cover-letter layout; undefined → backend renders classic. */
  letterLayoutId?: LetterLayoutId;
  locale: string;
  resumeOut: string;
  coverOut: string;
  activeOut: 'resume' | 'cover';
  wizardStep: number;
  /** Deterministic content-quality report for the most recent generation
   *  (ADR-007 addendum) — additive sibling to `meta`, never read by `stage`. */
  report: QualityReport | null;
}

type AnalyzeStage = 'idle' | 'running' | 'done';

interface AnalyzeSlice {
  resume: string;
  jobAd: string;
  stage: AnalyzeStage;
  result: AnalysisResult | null;
  analysisMode: AnalysisMode;
}

export type ResumeBuilderStage = 'interview' | 'generating' | 'done';

export interface ResumeBuilderSlice {
  answers: InterviewAnswers;
  wizardStep: number;
  stage: ResumeBuilderStage;
  output: string;
  language: string;
  locale: string;
  templateId: TemplateId;
  atsMode: boolean;
}

/**
 * Jobs-page state.
 *
 * The `scrape*` fields describe work that runs in the BACKEND and outlives any
 * route change, so they cannot live in `JobsPage`/`useScraping` component state:
 * navigating away used to discard the cancel handle, the diagnostics strip and
 * the replace/append bookkeeping while the Rust job kept streaming.
 *
 * Memory-only on purpose — this store is a plain `create<>()` with no persist
 * middleware, so quitting the app resets every field here. That means there is
 * no "job id left over from a previous app run" case to defend against; the
 * only lifetime that matters is the current session.
 */
export interface PostingsSearchSlice {
  state: PostingsSearchState;
  result: HybridSearchResult | null;
  /** The query the committed search ran for; '' = none. */
  committedQuery: string;
  /** Id of the newest issued search — older responses are discarded. */
  queryId: string | null;
}

interface JobsSlice {
  filter: string;
  /**
   * Committed hybrid-search state. Here (not in `usePostingsSearch`'s local
   * state) because the filter text above survives navigation: a remounted page
   * with a live filter chip but a reset search would filter on the raw query.
   */
  search: PostingsSearchSlice;
  sortBy: 'newest' | 'oldest' | 'company';
  viewMode: 'list' | 'split';
  selectedId: string | null;
  /** Persisted scroll offset of the virtualizer list container — restored on remount. */
  listScrollTop: number;
  /** Hide postings flagged as recruiting/staffing agencies (ADR-029 §i). */
  hideAgency: boolean;
  /**
   * View-only work-type filter applied to postings ALREADY on screen — no
   * re-scrape. Reads `posting.workType`, which the backend already computed;
   * no client-side classification. Empty = no filter. A posting with no
   * declared `workType` is undeclared and always KEPT, matching the backend's
   * keep-unknowns policy (see `features/jobs/lib/work-type-filter.ts`).
   *
   * Re-seeded to `scrapeForm.workTypes` by `useScraping.startScrape` at the
   * start of every genuinely NEW search (not "Show more") — otherwise this
   * control's baseline would read "Any" even when the backend actually
   * narrowed the result set to e.g. Remote, which is a false statement about
   * what's on screen. Not reset on "Show more" (same search signature), so a
   * mid-session manual adjustment here survives paging in more results.
   */
  workTypes: WorkTypeOption[];
  /**
   * The search criteria in the scrape drawer. Here rather than in `JobsPage`
   * because `lastSearchSignature` below is DERIVED from it: if the form reset on
   * navigation while the signature didn't (or vice versa) the two desync and the
   * next scrape mis-decides replace-vs-append.
   */
  scrapeForm: ScrapeFormState;
  /**
   * Signature of the search the currently-displayed postings came from. A scrape
   * whose signature matches APPENDS ("Show more"); a different one REPLACES.
   * Empty string = no search has run in this session.
   */
  lastSearchSignature: string;
  /**
   * Latched by `startScrape` when the signature changed; consumed by the first
   * `job.stream` item. Moves with `lastSearchSignature` — split across two
   * lifetimes they desync exactly like the form/signature pair above.
   */
  replacePending: boolean;
  /** jobId of the in-flight scrape; null when idle. The Cancel handle. */
  scrapeJobId: string | null;
  /** Outcome of the most recent finished scrape (scrape-form footer note). */
  scrapeOutcome: ScrapeOutcome | null;
  /** Per-board diagnostics of the most recent scrape (the chip strip). */
  scrapeSummaries: BoardScrapeSummary[];
  /** Sanitized note for an outright scrape failure (which has no per-board data). */
  scrapeFailureNote: string | null;
}

type ResumesTab = 'resumes' | 'coverLetters' | 'activity';

interface ResumesSlice {
  tab: ResumesTab;
  filter: string;
}

export type SettingsSection =
  | 'general'
  | 'appearance'
  | 'contact'
  | 'ai'
  | 'job'
  | 'resume'
  | 'accounts'
  | 'extension'
  | 'privacy'
  | 'performance'
  | 'developer'
  | 'about';

interface SettingsSlice {
  activeSection: SettingsSection;
}

interface AutopilotSlice {
  creating: boolean;
  editingId: string | null;
  wizardStep: number;
  wizardForm: WizardState | null;
  focusedId: string | null;
  /** The specific found-job url to scroll+highlight within the focused card
   *  (promoted from `lastAppliedJobUrl`); null for tray/deep-link focus, which
   *  only centers the card header. */
  focusedJobUrl: string | null;
  /**
   * The autopilot the user last applied from (deep-linked into the application
   * detail). Consumed once when the Autopilot page next mounts — promoted to
   * `focusedId` so pressing Back re-expands that card instead of collapsing it.
   */
  lastAppliedId: string | null;
  /** The found job's url the user applied from — promoted to `focusedJobUrl`
   *  alongside `lastAppliedId` so Back scrolls to that specific row. */
  lastAppliedJobUrl: string | null;
  /** Role filter on the found-jobs lists: the selected base-résumé ids, `null` = every role.
   *  Here (not route-local) so it survives navigating away and back. */
  roleFilter: string[] | null;
  /**
   * The Run/Apply banner `useAutopilotRun` shows on `AutopilotPage` — a start
   * failure, "all boards failed", or the backend's "already running" refusal.
   * Lives here (not a `useState` local to that hook) for the same reason
   * `JobsSlice.scrapeJobId` does: the hook is re-created from scratch on every
   * `AutopilotPage` mount, so a local `useState` discarded the banner on any
   * navigate-away-and-back, including the ONE case with no other trace at
   * all — the concurrent-run refusal, which (unlike a genuine failure) never
   * touches the persisted `runStatus` badge either.
   */
  error: string | null;
}

/**
 * Application-detail tailoring state — a SEPARATE slice from `autopilot` so the
 * application-detail surface owns its own wizard/template/ATS persistence and
 * never shares configuring state with the autopilot apply flow.
 * applyForId — which application id this configuring state belongs to (used to
 * reset on switch).
 */
interface ApplicationApplySlice {
  applyWizardStep: number;
  applyWizardForm: TailorWizardState | null;
  applyTemplateId: TemplateId;
  applyAtsMode: boolean;
  /** Per-export document accent (6-hex `#RRGGBB`); undefined = template palette. */
  applyAccent?: string;
  /** Per-export cover-letter layout; undefined → backend renders classic. */
  applyLetterLayoutId?: LetterLayoutId;
  applyForId: string | null;
  /** One-shot library-résumé id (the job's best fit when opened on the Jobs page, or the base
   *  résumé an autopilot found job was scored with) seeding the wizard when no sticky pick or recorded base résumé outranks it. */
  applySeedResumeId: string | null;
  /** One-shot match-level id (e.g. `strong`) carried from autopilot Apply so the
   *  detail header can show the badge; cleared when switching applications. */
  applyMatchLevel: string | null;
  /**
   * The staged pipeline run this application's TailorFlow session started
   * (or reconnected to) — survives navigating away and back (a Documents-tab
   * remount) within the same app session. Handed to `useTailorPipeline` as
   * `initialRunId`/`initialJobId`; never read anywhere else.
   *
   * Self-describing (`forId`) rather than reset-on-switch: the two apply
   * entry points (`usePostingActions`, `AutopilotPage`) set `applyForId`
   * atomically, before navigating, with no compensating clear of this field —
   * and `DocumentsTab` mounts (default tab) in the SAME commit as the
   * reset effect that would otherwise clear it, so a naive read can observe
   * the PREVIOUS application's run id on the very first render. Read this
   * ONLY when `forId === application.id`; a mismatch (any of the above, or
   * simply a different application) means "no run for this application",
   * full stop — no ordering to get right.
   */
  applyRun: { forId: string; runId: string; jobId: string } | null;
}

/**
 * Applications-page UI state.
 * collapsedSections — stage ids currently collapsed; all sections expanded by default.
 * filter — text filter applied across company/title/candidate.
 * stageGroup — pipeline-strip stage-group filter; null = every stage.
 * sort — list sort key applied within each stage section.
 * (The "flash a just-imported row once" highlight is now a `?highlight` search
 *  param consumed locally by `ApplicationsPage`, not session state.)
 */
interface ApplicationsSlice {
  collapsedSections: string[];
  filter: string;
  /** Active pipeline-strip stage group (see `features/applications/lib/pipeline`), or null for all. */
  stageGroup: string | null;
  /** Active list sort key (`updated` | `company` | `nextAction`). */
  sort: string;
  /** Applications layout (`list` | `board`); remembered for the session like sort/filter. */
  view?: string;
}

// Defaults

const AI_GENERATE_DEFAULTS: AIGenerateSlice = {
  resume: '',
  jobAd: '',
  stage: 'idle',
  meta: null,
  mode: 'ats',
  emphasis: [],
  target: 'both',
  templateId: 'classic',
  atsMode: false,
  locale: 'en',
  resumeOut: '',
  coverOut: '',
  activeOut: 'resume',
  wizardStep: 0,
  report: null,
};

const APPLICATION_APPLY_DEFAULTS: ApplicationApplySlice = {
  applyWizardStep: 0,
  applyWizardForm: null,
  applyTemplateId: 'classic',
  applyAtsMode: false,
  applyForId: null,
  applySeedResumeId: null,
  applyMatchLevel: null,
  applyRun: null,
};

const ANALYZE_DEFAULTS: AnalyzeSlice = {
  resume: '',
  jobAd: '',
  stage: 'idle',
  result: null,
  analysisMode: 'work',
};

const RESUME_BUILDER_DEFAULTS: ResumeBuilderSlice = {
  answers: {
    fullName: '',
    headline: '',
    summary: '',
    experience: [],
    education: [],
    skills: [],
    projects: [],
    publications: [],
    awards: [],
    volunteer: [],
    languages: [],
    certifications: [],
  },
  wizardStep: 0,
  stage: 'interview',
  output: '',
  language: 'en',
  locale: 'en',
  templateId: 'classic',
  atsMode: false,
};

/**
 * A FRESH jobs slice. Exported so tests (and any future reset path) can restore
 * a known baseline instead of hand-rolling a partial literal that silently
 * drifts from the interface.
 *
 * A factory rather than a shared constant: the slice holds arrays
 * (`scrapeSummaries`, and `boards`/`companies` inside `scrapeForm`), and a
 * single instance spread into every reset would alias them across resets.
 */
export function makeJobsDefaults(): JobsSlice {
  return {
    filter: '',
    search: { state: 'idle', result: null, committedQuery: '', queryId: null },
    sortBy: 'newest',
    viewMode: 'split',
    selectedId: null,
    listScrollTop: 0,
    hideAgency: false,
    workTypes: [],
    scrapeForm: makeScrapeFormDefaults(),
    lastSearchSignature: '',
    replacePending: false,
    scrapeJobId: null,
    scrapeOutcome: null,
    scrapeSummaries: [],
    scrapeFailureNote: null,
  };
}

// Store

interface SessionState {
  aiGenerate: AIGenerateSlice;
  analyze: AnalyzeSlice;
  resumeBuilder: ResumeBuilderSlice;
  jobs: JobsSlice;
  resumes: ResumesSlice;
  settings: SettingsSlice;
  autopilot: AutopilotSlice;
  applicationApply: ApplicationApplySlice;
  applications: ApplicationsSlice;
  /** Session-scoped job-summary cache for flows without a persisted applicationId. */
  jobSummaryCache: Record<string, string>;
  setCachedJobSummary: (key: string, summary: string) => void;

  setAIGenerate: (patch: Partial<AIGenerateSlice>) => void;
  resetAIGenerate: () => void;

  setAnalyze: (patch: Partial<AnalyzeSlice>) => void;
  resetAnalyze: () => void;

  setResumeBuilder: (patch: Partial<ResumeBuilderSlice>) => void;
  resetResumeBuilder: () => void;

  setJobs: (patch: Partial<JobsSlice>) => void;
  setResumes: (patch: Partial<ResumesSlice>) => void;
  setSettings: (patch: Partial<SettingsSlice>) => void;

  setAutopilot: (patch: Partial<AutopilotSlice>) => void;
  resetAutopilotWizard: () => void;

  setApplicationApply: (patch: Partial<ApplicationApplySlice>) => void;

  setApplications: (patch: Partial<ApplicationsSlice>) => void;
  toggleApplicationSection: (stageId: string) => void;
}

export const useSessionStore = create<SessionState>((set) => ({
  aiGenerate: { ...AI_GENERATE_DEFAULTS },
  analyze: { ...ANALYZE_DEFAULTS },
  resumeBuilder: { ...RESUME_BUILDER_DEFAULTS },
  jobs: makeJobsDefaults(),
  resumes: { tab: 'resumes', filter: '' },
  settings: { activeSection: 'general' },
  autopilot: {
    creating: false,
    editingId: null,
    wizardStep: 0,
    wizardForm: null,
    focusedId: null,
    focusedJobUrl: null,
    lastAppliedId: null,
    lastAppliedJobUrl: null,
    roleFilter: null,
    error: null,
  },
  applicationApply: { ...APPLICATION_APPLY_DEFAULTS },
  applications: { collapsedSections: [], filter: '', stageGroup: null, sort: 'updated' },
  jobSummaryCache: {},
  setCachedJobSummary: (key, summary) =>
    set((s) => ({ jobSummaryCache: { ...s.jobSummaryCache, [key]: summary } })),

  setAIGenerate: (patch) => set((s) => ({ aiGenerate: { ...s.aiGenerate, ...patch } })),
  resetAIGenerate: () => set({ aiGenerate: { ...AI_GENERATE_DEFAULTS } }),

  setAnalyze: (patch) => set((s) => ({ analyze: { ...s.analyze, ...patch } })),
  resetAnalyze: () => set({ analyze: { ...ANALYZE_DEFAULTS } }),

  setResumeBuilder: (patch) => set((s) => ({ resumeBuilder: { ...s.resumeBuilder, ...patch } })),
  resetResumeBuilder: () => set({ resumeBuilder: { ...RESUME_BUILDER_DEFAULTS } }),

  setJobs: (patch) => set((s) => ({ jobs: { ...s.jobs, ...patch } })),
  setResumes: (patch) => set((s) => ({ resumes: { ...s.resumes, ...patch } })),
  setSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),

  setAutopilot: (patch) => set((s) => ({ autopilot: { ...s.autopilot, ...patch } })),
  resetAutopilotWizard: () =>
    set((s) => ({
      autopilot: {
        ...s.autopilot,
        creating: false,
        editingId: null,
        wizardStep: 0,
        wizardForm: null,
      },
    })),

  setApplicationApply: (patch) =>
    set((s) => ({ applicationApply: { ...s.applicationApply, ...patch } })),

  setApplications: (patch) => set((s) => ({ applications: { ...s.applications, ...patch } })),
  toggleApplicationSection: (stageId) =>
    set((s) => {
      const collapsed = s.applications.collapsedSections;
      const next = collapsed.includes(stageId)
        ? collapsed.filter((id) => id !== stageId)
        : [...collapsed, stageId];
      return { applications: { ...s.applications, collapsedSections: next } };
    }),
}));
