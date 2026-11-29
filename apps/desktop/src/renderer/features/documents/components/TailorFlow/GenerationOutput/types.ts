import type { ReactNode } from 'react';

import type { QualityPipelineReview } from '@/components/generation/QualityReportPanel';
import type { GenerationMeta, LetterLayoutId, QualityReport, TemplateId } from '@/lib/generate';

import type { TailorTarget } from '../lib/tailor-target';

export interface GenerationOutputProps {
  target: TailorTarget;
  /** Whether the posting has a saved tailored résumé to show at all. Only ever
   *  `false` for a cover-only run on a posting that has never produced one —
   *  a `resume`/`both` run always has (or is producing) its own. */
  hasResume: boolean;
  activeOut: 'resume' | 'cover';
  setActiveOut: (o: 'resume' | 'cover') => void;
  // Render-time template/ATS (sticky store) — drives BOTH the preview here and the
  // export in useTailorPipeline. The Customize panel mutates them; no regeneration.
  templateId: TemplateId;
  atsMode: boolean;
  /** Per-export document accent (6-hex); undefined = template palette. */
  accent?: string;
  /** Per-export cover-letter layout; undefined → the backend renders classic. */
  letterLayoutId?: LetterLayoutId;
  /** Export/preview market (from `useTailorPipeline`'s `resolveMarket`) — mirrors
   *  the real export so the live preview's letter conventions (salutation,
   *  sign-off) match the downloaded document instead of silently falling back
   *  to "intl" (see `PdfPreview`'s `locale` prop). */
  market?: string;
  onTemplateChange: (id: TemplateId) => void;
  onAtsModeChange: (v: boolean) => void;
  onAccentChange: (accent: string | undefined) => void;
  onLetterLayoutChange: (id: LetterLayoutId) => void;
  output: string;
  onEdit: (text: string) => void;
  editable: boolean;
  meta: GenerationMeta | null;
  report?: QualityReport | null;
  /**
   * Staged-run extras for the ACTIVE document's badge/panel (section Fix,
   * per-bullet fabrication review) — see `QualityPipelineReview`. Absent for
   * a fast-path report; the badge then renders exactly as it always did.
   */
  pipeline?: QualityPipelineReview;
  /** Re-run validation on the active document — this is the only surface with
   *  inline editing, so it is also the only one that can go stale mid-session. */
  onRecheck?: () => void;
  rechecking?: boolean;
  copied: boolean;
  onCopy: () => void;
  exportOpen: boolean;
  setExportOpen: React.Dispatch<React.SetStateAction<boolean>>;
  onExport: (fmt: 'pdf' | 'docx' | 'txt') => void;
  /** Where the last PDF/DOCX résumé export was saved — feeds the ATS view panel. */
  atsViewPath?: string | null;
  jobDesc: string;
  onJobDescChange: (v: string) => void;
  hasDesc: boolean;
  fetchingDesc: boolean;
  jobUrl?: string;
  /** Saved résumé backing this generation — threaded to the job-ad panel's Score view. */
  resumeId?: string;
  jobAdSummary: {
    summary: string;
    generating: boolean;
    error: string | null;
    generate: () => void;
    language: string;
    setLanguage: (v: string) => void;
  };
  /** Active review notices (needs-review, weak analysis, projects restored) —
   *  their count drives the toolbar's Review chip, which is hidden when empty. */
  reviewNotices?: { id: string; node: ReactNode }[];
  /** Actions-menu entries; an absent handler omits the entry. */
  onRegenerate?: () => void;
  onShowRuns?: () => void;
}
