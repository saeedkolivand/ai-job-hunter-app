import { Check, Copy, Download, FileText, LayoutTemplate, Loader2 } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';

import { useTranslation } from '@ajh/translations';
import { Button, cn } from '@ajh/ui';

import { AtsModeToggle } from '@/components/generation/AtsModeToggle';
import { AtsViewPanel } from '@/components/generation/AtsViewPanel';
import { EditableOutput } from '@/components/generation/EditableOutput';
import { LetterLayoutPicker } from '@/components/generation/LetterLayoutPicker';
import { PdfPreview } from '@/components/generation/PdfPreview';
import { QualityBadge } from '@/components/generation/QualityReportPanel';
import {
  buildFilename,
  type GenerationMeta,
  isDecoratedLetterLayout,
  type LetterLayoutId,
  type QualityReport,
  resolveMarket,
  shouldClearAtsMode,
  type TemplateId,
  TEMPLATES,
} from '@/lib/generate';

import { ExportModal } from '../ExportModal';
import { TrimPanel } from '../TrimPanel';
import { RegenerateBar } from './RegenerateBar';
import { ReportNotices } from './ReportNotices';
import { useCommittedPreview } from './useCommittedPreview';

interface OutputPanelDoneProps {
  resumeOut: string;
  coverOut: string;
  activeOut: 'resume' | 'cover';
  meta: GenerationMeta | null;
  /** Deterministic content-quality report for the current session, if any. */
  report?: QualityReport | null;
  /**
   * Re-runs validation on the active document's current text. Owned by the HOST
   * (`useQualityRecheck` in AIGeneratePage), not by this panel: the panel is
   * unmounted the moment a Regenerate switches the stage, which would freeze the
   * hook's ownership epoch and its live-session reads mid-flight. Omit to hide
   * the panel's "Re-check" action (the badge/report still render).
   */
  onRecheck?: () => void;
  rechecking?: boolean;
  mode: string;
  templateId: TemplateId;
  /** ATS single-column override — must match the export so the preview is faithful. */
  atsMode: boolean;
  /** Per-export document accent (6-hex) — must match the export so preview is faithful. */
  accent?: string;
  /** Per-export cover-letter layout — must match the export so the cover preview is faithful. */
  letterLayoutId?: LetterLayoutId;
  /**
   * Flips ATS-safe mode from the cover tab. The layout picker below can put a
   * DECORATED layout on the letter after generation (rail / monogram tile /
   * band), and this panel replaces the wizard once the run is done — without
   * this the only off switch for that decoration would be a regeneration.
   * Omit to hide the toggle (hosts that don't own an atsMode setter).
   */
  onAtsModeChange?: (enabled: boolean) => void;
  /** Export market/locale — drives the cover-letter preview layout (#24). */
  locale?: string;
  onActiveOutChange: (out: 'resume' | 'cover') => void;
  /** Forwards a picked layout — shown on the cover tab only, threaded to preview + export.
   *  Optional: resume-only hosts (resume builder) never render a cover tab. */
  onLetterLayoutChange?: (id: LetterLayoutId) => void;
  onCopy: () => void;
  onExport: (fmt: 'pdf' | 'docx' | 'txt') => Promise<void>;
  /** Where the last PDF/DOCX résumé export was saved — shows the "what an ATS sees" panel. */
  atsViewPath?: string | null;
  onOutputChange: (value: string) => void;
  onRegenerate: () => void;
  copied: boolean;
  isGenerating?: boolean;
  /** Aborts the still-streaming cover letter (progressive reveal); the résumé is kept. */
  onCancel?: () => void;
  /** Source résumé text — forwarded to the editor's link-suggestion pick-list. */
  sourceResume?: string;
  /** Raw job ad — ranks the trim panel's suggestions. Omitted disables the panel. */
  jobAd?: string;
  /** Which document is still streaming during progressive reveal (#23), or null. */
  generatingDoc?: 'resume' | 'cover' | null;
}

export function OutputPanelDone({
  resumeOut,
  coverOut,
  activeOut,
  meta,
  report,
  onRecheck,
  rechecking,
  mode,
  templateId,
  atsMode,
  accent,
  letterLayoutId,
  locale,
  onActiveOutChange,
  onLetterLayoutChange,
  onAtsModeChange,
  onCopy,
  onExport,
  atsViewPath = null,
  onOutputChange,
  onRegenerate,
  copied,
  isGenerating = false,
  onCancel,
  generatingDoc = null,
  sourceResume,
  jobAd,
}: OutputPanelDoneProps) {
  const { t } = useTranslation();
  const [exportOpen, setExportOpen] = useState(false);
  // Rendered page count for the active doc, reported by PdfPreview — drives the
  // résumé trim panel.
  const [pageCount, setPageCount] = useState(0);

  const { committed, isPending, handleOutputChange, handleBlur } = useCommittedPreview(
    resumeOut,
    coverOut,
    activeOut,
    onOutputChange
  );

  const docType = activeOut === 'resume' ? 'resume' : 'cover-letter';
  // The cover letter's preview layout follows the resolved market (job country →
  // language → override), exactly like the real export; résumé keeps the locale.
  const coverLocale = resolveMarket({
    jobCountry: meta?.jobCountry,
    targetLanguage: meta?.targetLanguage,
    override: locale,
  });
  const previewLocale = docType === 'cover-letter' ? coverLocale : locale;
  // The sibling document's own locale (the letter resolves a market, the résumé doesn't).
  const siblingLocale = docType === 'cover-letter' ? locale : coverLocale;
  // Hold the sibling back while IT is still generating, so streamed updates don't
  // re-render (and blank) it inside the open viewer — same gate as `paused`.
  const siblingOut = activeOut === 'resume' ? 'cover' : 'resume';
  const siblingText =
    generatingDoc === siblingOut ? undefined : siblingOut === 'cover' ? coverOut : resumeOut;

  // If the active tab has no content but the other does, switch automatically
  useEffect(() => {
    if (activeOut === 'resume' && !resumeOut && coverOut) onActiveOutChange('cover');
    if (activeOut === 'cover' && !coverOut && resumeOut) onActiveOutChange('resume');
  }, [activeOut, resumeOut, coverOut, onActiveOutChange]);

  // The cover tab's ATS switch, or null when it would be pointless: the host
  // owns no atsMode setter, or the picked layout has no decoration to drop.
  // Holding the CALLBACK (not a boolean) keeps the render site type-narrowed.
  const atsToggleChange =
    onAtsModeChange && isDecoratedLetterLayout(letterLayoutId) ? onAtsModeChange : null;

  // Switching AWAY from a decorated layout releases the shared flag, so the next
  // decorated layout does not come back silently pre-ATS'd — unless a design-tier
  // résumé template is still reading it. `resumeOut` is the résumé-in-run fact
  // here (a cover-only run never produces one), and without it a cover-only run
  // under a design-tier template would keep the flag alive for a document that
  // is not in the export.
  const handleLetterLayoutChange = (id: LetterLayoutId) => {
    onLetterLayoutChange?.(id);
    const release = shouldClearAtsMode(templateId, isDecoratedLetterLayout(id), Boolean(resumeOut));
    if (onAtsModeChange && release) onAtsModeChange(false);
  };

  const currentOutput = activeOut === 'resume' ? resumeOut : coverOut;
  const currentMeta = meta;

  return (
    <motion.div
      key="done"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="flex min-h-0 flex-1 flex-col overflow-y-auto"
    >
      {/* Output toolbar */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-[var(--border-clear)] px-6 py-3">
        <div className="flex min-w-0 flex-wrap items-center gap-1">
          {(
            [
              ...(resumeOut || generatingDoc === 'resume'
                ? [{ id: 'resume' as const, label: t('aiGenerate.resume') }]
                : []),
              ...(coverOut || generatingDoc === 'cover'
                ? [{ id: 'cover' as const, label: t('aiGenerate.coverLetter') }]
                : []),
            ] as { id: 'resume' | 'cover'; label: string }[]
          ).map(({ id, label }) => (
            <Button
              key={id}
              onClick={() => onActiveOutChange(id)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all h-auto',
                activeOut === id
                  ? 'bg-brand/15 text-brand-soft'
                  : 'text-foreground/45 hover:text-foreground/70'
              )}
            >
              {label}
              {/* #23 — the document still streaming in the background gets a spinner. */}
              {generatingDoc === id && (
                <Loader2 size={10} className="animate-spin text-brand-soft" />
              )}
            </Button>
          ))}
        </div>
        <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">
          {isGenerating && onCancel && (
            <Button variant="ghost" size="sm" onClick={onCancel}>
              {t('aiGenerate.cancelGeneration')}
            </Button>
          )}
          <QualityBadge
            report={report}
            docKind={activeOut === 'resume' ? 'resume' : 'coverLetter'}
            currentText={currentOutput}
            onRecheck={onRecheck}
            rechecking={rechecking}
            // The editor's own change handler, so a "Remove" from the review
            // is an ordinary edit (debounced commit → preview → save), not a
            // side channel. Withheld while a generation is streaming — the
            // editor is disabled then, and the review says so instead of
            // silently dropping the edit.
            onDocumentTextChange={isGenerating ? undefined : handleOutputChange}
          />
          <Button
            onClick={onCopy}
            disabled={isGenerating}
            className="flex items-center gap-1.5 rounded-lg bg-muted px-2.5 py-1.5 text-[11px] text-foreground/55 hover:bg-card hover:text-foreground transition-colors h-auto disabled:opacity-30 disabled:pointer-events-none"
          >
            {copied ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
            {copied ? t('aiGenerate.copied') : t('aiGenerate.copy')}
          </Button>
          <Button
            onClick={() => setExportOpen(true)}
            disabled={isGenerating}
            className="flex items-center gap-1.5 rounded-lg bg-brand/15 px-2.5 py-1.5 text-[11px] font-medium text-brand-soft hover:bg-brand/20 transition-colors h-auto disabled:opacity-30 disabled:pointer-events-none"
          >
            <Download size={11} />
            {t('aiGenerate.export')}
          </Button>
        </div>
      </div>

      {/* Hand-edit nudge — once per generation: keyed by the report's timestamp
          so a NEW generation remounts (and re-shows) it, while ordinary
          re-renders (edits, tab switches) leave a dismissal in place. */}
      <ReportNotices report={report} isResume={activeOut === 'resume'} />

      {/* Filename preview + active template (#12 — template info on top of the
          resume box; templates apply to résumés, so it's hidden for cover letters). */}
      {(currentMeta || activeOut === 'resume') && (
        <div className="shrink-0 border-b border-[var(--border-clear)] px-6 py-2 flex items-center gap-2 text-[10px] text-foreground/30">
          {currentMeta && (
            <>
              <FileText size={10} />
              <span className="font-mono">
                {buildFilename(
                  currentMeta,
                  activeOut === 'resume' ? 'resume' : 'cover-letter',
                  'pdf'
                )}
              </span>
            </>
          )}
          {activeOut === 'resume' && (
            <span className="ml-auto flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-foreground/45">
              <LayoutTemplate size={10} />
              {t('aiGenerate.templateLabel')}: {TEMPLATES[templateId].name}
            </span>
          )}
        </div>
      )}

      {/* Letter-layout picker — cover tab only (the layout only affects the letter;
          mirrors GenerationOutput's cover-only strip). Threaded to preview + export.
          The ATS-safe toggle rides along whenever the picked layout has a
          decoration to drop, so choosing e.g. Monogram here never leaves its
          initials tile (which extraction reads as "JS Jane Smith") switch-less. */}
      {activeOut === 'cover' && onLetterLayoutChange && (
        <div className="shrink-0 space-y-2 border-b border-[var(--border-clear)] px-6 py-2">
          <LetterLayoutPicker value={letterLayoutId} onChange={handleLetterLayoutChange} />
          {atsToggleChange && (
            <AtsModeToggle
              checked={atsMode}
              onChange={atsToggleChange}
              hintKey="aiGenerate.atsModeHintLetter"
              className="w-fit"
            />
          )}
          {/* Announce the toggle's ARRIVAL — picking Monogram inserts it with no
              other signal. Always mounted (a live region cannot announce its own
              first render) and `sr-only`, so it costs no height. */}
          <span role="status" aria-live="polite" className="sr-only">
            {atsToggleChange ? t('aiGenerate.atsToggleAvailable') : ''}
          </span>
        </div>
      )}

      {/* Editing locked while cover letter is still streaming (#23 progressive reveal). */}
      {generatingDoc === 'cover' && (
        <div className="shrink-0 flex items-center gap-2 border-b border-amber-400/20 bg-amber-400/5 px-6 py-2 text-[11px] text-amber-400/80">
          <Loader2 size={11} className="animate-spin shrink-0" />
          {t('aiGenerate.coverStillGenerating')}
        </div>
      )}

      {/* Output — prettified Preview or raw Edit; the raw string stays canonical,
          so copy/export read exactly what's edited (incl. inline AI rewrites). */}
      <div className="flex min-h-64 flex-1 flex-col overflow-hidden px-6 py-4">
        <EditableOutput
          value={currentOutput}
          onChange={handleOutputChange}
          onBlur={handleBlur}
          isPending={isPending}
          disabled={isGenerating}
          docType={docType}
          meta={meta}
          sourceResume={sourceResume}
          className="flex h-full w-full flex-col overflow-hidden"
          previewSlot={
            <PdfPreview
              text={committed}
              docType={docType}
              meta={meta}
              templateId={templateId}
              atsMode={atsMode}
              accent={accent}
              letterLayoutId={letterLayoutId}
              locale={previewLocale}
              siblingText={siblingText}
              siblingLocale={siblingLocale}
              paused={generatingDoc === activeOut}
              onPageCount={setPageCount}
              className="h-full w-full"
            />
          }
        />
      </div>

      {/* Advisory length check — résumés only (a cover letter's one page is a
          different rule, owned by the letter conventions, not this ranking). */}
      {activeOut === 'resume' && jobAd && (
        <TrimPanel
          resumeText={committed}
          jobText={jobAd}
          pages={pageCount}
          locale={previewLocale}
          templateBodyPt={TEMPLATES[templateId].bodyPt}
        />
      )}

      {/* What an ATS parsed from the last résumé export (hidden on the cover tab). */}
      {activeOut === 'resume' && atsViewPath && (
        <div className="shrink-0 max-h-60 overflow-y-auto px-6 pb-2">
          <AtsViewPanel path={atsViewPath} />
        </div>
      )}

      {/* Re-generate option */}
      <RegenerateBar mode={mode} meta={meta} onRegenerate={onRegenerate} />

      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        meta={meta}
        docType={activeOut === 'resume' ? 'resume' : 'cover-letter'}
        onExport={onExport}
      />
    </motion.div>
  );
}
