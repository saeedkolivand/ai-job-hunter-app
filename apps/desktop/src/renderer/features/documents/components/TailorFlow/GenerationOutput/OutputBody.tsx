import { Check } from 'lucide-react';

import { TEST_IDS } from '@ajh/test-ids';
import { useTranslation } from '@ajh/translations';
import { Button } from '@ajh/ui';

import { AtsViewPanel } from '@/components/generation/AtsViewPanel';
import { EditableOutput } from '@/components/generation/EditableOutput';
import { HandEditNudge } from '@/components/generation/HandEditNudge';
import { MissingMetricsCard } from '@/components/generation/MissingMetricsCard';
import { PdfPreview } from '@/components/generation/PdfPreview';

import { JobAdView } from '../JobAdView';
import { OutputPanels } from './OutputPanels';
import type { GenerationOutputProps } from './types';
import type { useCommittedPreview } from './useCommittedPreview';
import { panelId, type PanelKey } from './useOutputPanels';

interface OutputBodyProps extends GenerationOutputProps {
  open: Record<PanelKey, boolean>;
  editing: boolean;
  setEditing: (editing: boolean) => void;
  committedPreview: ReturnType<typeof useCommittedPreview>;
  hasResumeTab: boolean;
  scoreSnapshot: string;
  showAts: boolean;
}

/**
 * The scrollport under the toolbar: collapsible panels, then the document (the
 * PDF preview, or the editor while editing) with the job-ad side panel beside
 * it. ONLY the toolbar pins — panels scroll WITH the document; pinning them too
 * costs more permanent chrome than a small window can spare. The document
 * region carries a `min-h-[20rem]` FLOOR, which is what makes this a real
 * scrollport (every child is `flex-1`/`h-full`, so content would otherwise
 * always fit exactly and `overflow-y-auto` could never engage). The toolbar is
 * a flex SIBLING, not sticky chrome, so it cannot obscure a focused element
 * (WCAG 2.4.11); `tabIndex={0}` keeps the scrollport keyboard-scrollable.
 */
export function OutputBody(props: OutputBodyProps) {
  const {
    activeOut,
    output,
    editable,
    meta,
    report,
    market,
    templateId,
    atsMode,
    accent,
    letterLayoutId,
    atsViewPath,
    open,
    editing,
    setEditing,
    committedPreview: { committed, pending, handleEdit, handleBlur },
    showAts,
  } = props;
  const { t } = useTranslation();
  const docType = activeOut === 'resume' ? 'resume' : 'cover-letter';

  const preview = (
    <PdfPreview
      text={committed[activeOut]}
      docType={docType}
      meta={meta}
      templateId={templateId}
      atsMode={atsMode}
      accent={accent}
      letterLayoutId={letterLayoutId}
      locale={market}
      // Held back while a run is generating (`editable` false), like `paused`, so
      // streamed updates don't re-render the sibling inside the open viewer. One
      // market serves both documents here, so the sibling shares `market`.
      siblingText={editable ? committed[activeOut === 'resume' ? 'cover' : 'resume'] : undefined}
      siblingLocale={market}
      paused={!editable}
      className="h-full w-full"
    />
  );

  return (
    <div
      role="region"
      aria-label={
        activeOut === 'resume'
          ? t('autopilot.apply.target.resume')
          : t('autopilot.apply.target.cover')
      }
      tabIndex={0}
      className="flex min-h-0 flex-1 flex-col overflow-y-auto"
    >
      <OutputPanels
        open={open}
        hasResumeTab={props.hasResumeTab}
        resumeId={props.resumeId}
        scoreSnapshot={props.scoreSnapshot}
        reviewNotices={props.reviewNotices ?? []}
        target={props.target}
        activeOut={activeOut}
        meta={meta}
        templateId={templateId}
        atsMode={atsMode}
        accent={accent}
        letterLayoutId={letterLayoutId}
        onTemplateChange={props.onTemplateChange}
        onAtsModeChange={props.onAtsModeChange}
        onAccentChange={props.onAccentChange}
        onLetterLayoutChange={props.onLetterLayoutChange}
      />
      {/* Inside the scrollport, never above it: as a fixed sibling of this region
          it took the height the preview needed and hid it (and Customize). */}
      <MissingMetricsCard
        report={report}
        docKind={activeOut === 'resume' ? 'resume' : 'coverLetter'}
        className="mx-3 mt-2"
      />
      {/* Hand-edit nudge — only while editing; keyed by the report's timestamp so a
          NEW generation remounts (and re-shows) it, while ordinary re-renders
          leave a dismissal in place. */}
      {editing && report && <HandEditNudge key={report.generatedAt} className="mx-3 mt-2" />}
      <div className="flex min-h-[20rem] flex-1 flex-col gap-3 px-3 py-2 lg:flex-row">
        <div
          data-testid={TEST_IDS.documents.documentRegion}
          className="flex min-h-[20rem] min-w-0 flex-1 flex-col"
        >
          {editing ? (
            <>
              <div className="mb-2 flex shrink-0 justify-end">
                <Button
                  type="button"
                  variant="glass"
                  size="sm"
                  onClick={() => {
                    handleBlur();
                    setEditing(false);
                  }}
                  className="gap-1.5"
                >
                  <Check size={12} />
                  {t('autopilot.apply.toolbar.done')}
                </Button>
              </div>
              <EditableOutput
                value={output}
                onChange={handleEdit}
                onBlur={handleBlur}
                isPending={pending}
                disabled={!editable}
                docType={docType}
                meta={meta}
                defaultView="edit"
                className="flex min-h-0 flex-1 flex-col overflow-hidden"
                textAreaClassName="h-full w-full bg-transparent text-[11px] leading-relaxed text-foreground/75 placeholder:text-foreground/20"
                previewSlot={preview}
              />
            </>
          ) : (
            preview
          )}
        </div>
        {open.jobAd && (
          <aside
            id={panelId('jobAd')}
            aria-label={t('autopilot.apply.tabs.jobAd')}
            className="flex min-h-[20rem] w-full shrink-0 flex-col gap-2 lg:w-[24rem]"
          >
            <JobAdView
              jobDesc={props.jobDesc}
              onJobDescChange={props.onJobDescChange}
              summary={props.jobAdSummary.summary}
              generating={props.jobAdSummary.generating}
              error={props.jobAdSummary.error}
              onGenerateSummary={props.jobAdSummary.generate}
              language={props.jobAdSummary.language}
              onLanguageChange={props.jobAdSummary.setLanguage}
              hasDesc={props.hasDesc}
              fetchingDesc={props.fetchingDesc}
              jobUrl={props.jobUrl}
              resumeId={props.resumeId}
            />
            {showAts && atsViewPath && <AtsViewPanel path={atsViewPath} />}
          </aside>
        )}
      </div>
    </div>
  );
}
