import { Check, Copy, History, Pencil, RefreshCw, ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';

import { useTranslation } from '@ajh/translations';
import type { ActionMenuItem, SegmentedOption } from '@ajh/ui';

import { type ExportFormat, ExportPicker } from '@/components/generation/ExportPicker';
import { MissingMetricsCard } from '@/components/generation/MissingMetricsCard';
import { QualityBadge } from '@/components/generation/QualityReportPanel';

import { OutputBody } from './GenerationOutput/OutputBody';
import { ResultsToolbar } from './GenerationOutput/ResultsToolbar';
import type { GenerationOutputProps } from './GenerationOutput/types';
import { useCommittedPreview } from './GenerationOutput/useCommittedPreview';
import { useMatchChip } from './GenerationOutput/useMatchChip';
import { useOutputPanels } from './GenerationOutput/useOutputPanels';
import { useScoreSnapshot } from './GenerationOutput/useScoreSnapshot';

export function GenerationOutput(props: GenerationOutputProps) {
  const {
    target,
    hasResume,
    activeOut,
    setActiveOut,
    output,
    onEdit,
    editable,
    report,
    pipeline,
    onRecheck,
    rechecking,
    copied,
    onCopy,
    exportOpen,
    setExportOpen,
    onExport,
    atsViewPath,
    jobDesc,
    resumeId,
    reviewNotices = [],
    onRegenerate,
    onShowRuns,
  } = props;
  const { t } = useTranslation();
  const panels = // Untraceable claims are a trust issue: a needs-review run opens its Review panel
    // on first mount; every other notice stays collapsed behind the chip.
    useOutputPanels({ review: reviewNotices.some((n) => n.id === 'needsReview') });
  const [editing, setEditing] = useState(false);
  // Highlighted format in the export picker. The picker is immediate (a click
  // downloads), so this only tracks the visual selection between opens.
  const [exportFormat, setExportFormat] = useState<ExportFormat>('pdf');

  const scoreSnapshot = useScoreSnapshot(jobDesc, report?.generatedAt);
  const committedPreview = useCommittedPreview(activeOut, output, onEdit);

  // Does this panel show a résumé tab at all? ONE definition, read by both the
  // output switch below and the ATS-flag release in `OutputOptionStrips` — a
  // `resume`/`both` run always has one; a cover-only run does only when the
  // posting already carries a saved tailored résumé from an earlier run. Off
  // `target`, never `activeOut`: deriving the list from which tab happens to be
  // SELECTED once rendered a cover-only run as one tab labelled "Resume". A
  // saved résumé stays an exportable tab (review-inert — see
  // `useTailorPipeline`'s `reviewableOut`), so the shared ATS flag must stay
  // alive for it: that is why both readers share this one predicate.
  const hasResumeTab = target !== 'cover' || hasResume;
  const outputOptions = useMemo<readonly SegmentedOption<'resume' | 'cover'>[]>(() => {
    const keys: ('resume' | 'cover')[] =
      target === 'both'
        ? ['resume', 'cover']
        : target === 'cover'
          ? hasResumeTab
            ? ['cover', 'resume']
            : ['cover']
          : ['resume'];
    return keys.map((o) => ({
      value: o,
      label:
        o === 'resume' ? t('autopilot.apply.target.resume') : t('autopilot.apply.target.cover'),
    }));
  }, [target, hasResumeTab, t]);

  const match = useMatchChip(resumeId, scoreSnapshot, activeOut === 'resume');
  const showAts = activeOut === 'resume' && !!atsViewPath;

  const actions: ActionMenuItem[] = [
    {
      label: copied ? t('autopilot.apply.copied') : t('autopilot.apply.copy'),
      icon: copied ? <Check size={13} /> : <Copy size={13} />,
      disabled: !output,
      onSelect: () => void onCopy(),
    },
    {
      label: t('autopilot.apply.toolbar.editText'),
      icon: <Pencil size={13} />,
      disabled: !editable,
      onSelect: () => setEditing(true),
    },
    ...(onShowRuns
      ? [{ label: t('pipeline.runs.title'), icon: <History size={13} />, onSelect: onShowRuns }]
      : []),
    ...(onRegenerate
      ? [
          {
            label: t('autopilot.apply.wizard.results.regenerate'),
            icon: <RefreshCw size={13} />,
            onSelect: onRegenerate,
          },
        ]
      : []),
    ...(showAts
      ? [
          {
            label: t('autopilot.apply.toolbar.atsView'),
            icon: <ShieldCheck size={13} />,
            onSelect: () => panels.show('jobAd'),
          },
        ]
      : []),
  ];

  // Height-bounded root (`min-h-0 flex-1` inside the caller's `h-full` column):
  // the toolbar stays put and the scrollport in `OutputBody` does the scrolling
  // (docs/PATTERNS.md §13). Never give the root an intrinsic min-height — that
  // pushes the scroll boundary up to the caller and the toolbar scrolls away.
  // The height chain above is load-bearing too (asserted in TailorFlow.test.tsx).
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-foreground/[0.06] bg-foreground/[0.02]">
      <ResultsToolbar
        outputOptions={outputOptions}
        activeOut={activeOut}
        onOutputChange={setActiveOut}
        matchLabel={match.label}
        reviewCount={reviewNotices.length}
        qualityBadge={
          <QualityBadge
            report={report}
            docKind={activeOut === 'resume' ? 'resume' : 'coverLetter'}
            currentText={output}
            pipeline={pipeline}
            onRecheck={onRecheck}
            rechecking={rechecking}
            // The editor's own change handler, so a "Remove" from the review is an
            // ordinary edit on the same commit/save path. Withheld while locked.
            onDocumentTextChange={editable ? committedPreview.handleEdit : undefined}
          />
        }
        open={panels.open}
        onToggle={panels.toggle}
        exportDisabled={!output}
        onExportPdf={() => void onExport('pdf')}
        onChooseFormat={() => setExportOpen(true)}
        actions={actions}
      />
      {/* Format picker — the shared, focus-trapped ModalShell ExportPicker
          (immediate mode), reached from the chevron beside Export PDF. */}
      <ExportPicker
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        format={exportFormat}
        onFormatChange={setExportFormat}
        onExport={(fmt) => void onExport(fmt)}
        zIndex={700}
      />
      {!panels.open.score && match.egressNotice && (
        <div className="shrink-0 px-3 pt-2">{match.egressNotice}</div>
      )}
      <MissingMetricsCard
        report={report}
        docKind={activeOut === 'resume' ? 'resume' : 'coverLetter'}
        className="m-3"
      />
      <OutputBody
        {...props}
        open={panels.open}
        editing={editing}
        setEditing={setEditing}
        committedPreview={committedPreview}
        hasResumeTab={hasResumeTab}
        scoreSnapshot={scoreSnapshot}
        showAts={showAts}
      />
    </div>
  );
}
