import { ChevronDown, Download, FileText, SlidersHorizontal } from 'lucide-react';
import type { ReactNode } from 'react';

import { TEST_IDS } from '@ajh/test-ids';
import { useTranslation } from '@ajh/translations';
import {
  ActionMenu,
  type ActionMenuItem,
  Button,
  SegmentedControl,
  type SegmentedOption,
} from '@ajh/ui';

import { PanelToggle } from './PanelToggle';
import type { PanelKey } from './useOutputPanels';

interface ResultsToolbarProps {
  outputOptions: readonly SegmentedOption<'resume' | 'cover'>[];
  activeOut: 'resume' | 'cover';
  onOutputChange: (o: 'resume' | 'cover') => void;
  /** Null hides the Match chip (no measured score). */
  matchLabel: string | null;
  /** 0 hides the Review chip. */
  reviewCount: number;
  qualityBadge: ReactNode;
  open: Record<PanelKey, boolean>;
  onToggle: (panel: PanelKey) => void;
  exportDisabled: boolean;
  onExportPdf: () => void;
  onChooseFormat: () => void;
  actions: ActionMenuItem[];
}

/** The one results toolbar: output switch + status chips left; Customize, Job ad, Export, actions right. */
export function ResultsToolbar({
  outputOptions,
  activeOut,
  onOutputChange,
  matchLabel,
  reviewCount,
  qualityBadge,
  open,
  onToggle,
  exportDisabled,
  onExportPdf,
  onChooseFormat,
  actions,
}: ResultsToolbarProps) {
  const { t } = useTranslation();
  return (
    <div className="shrink-0 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-foreground/[0.06] px-3 py-2">
      <div className="flex flex-wrap items-center gap-2">
        <SegmentedControl
          ariaLabel={t('autopilot.apply.tabs.outputTabs')}
          options={outputOptions}
          value={activeOut}
          onChange={onOutputChange}
          size="sm"
        />
        {matchLabel && (
          <PanelToggle
            panel="score"
            open={open.score}
            onToggle={onToggle}
            testId={TEST_IDS.documents.matchChip}
          >
            {matchLabel}
          </PanelToggle>
        )}
        {reviewCount > 0 && (
          <PanelToggle
            panel="review"
            open={open.review}
            onToggle={onToggle}
            testId={TEST_IDS.documents.reviewChip}
          >
            {t('autopilot.apply.toolbar.reviewChip', { count: reviewCount })}
          </PanelToggle>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {qualityBadge}
        <PanelToggle
          panel="customize"
          open={open.customize}
          onToggle={onToggle}
          icon={<SlidersHorizontal size={11} />}
        >
          {t('autopilot.apply.toolbar.customize')}
        </PanelToggle>
        <PanelToggle
          panel="jobAd"
          open={open.jobAd}
          onToggle={onToggle}
          icon={<FileText size={11} />}
        >
          {t('autopilot.apply.tabs.jobAd')}
        </PanelToggle>
        <div className="flex items-center">
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={exportDisabled}
            onClick={onExportPdf}
            className="gap-1.5 rounded-r-none"
          >
            <Download size={12} />
            {t('autopilot.apply.toolbar.exportPdf')}
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={exportDisabled}
            onClick={onChooseFormat}
            aria-label={t('autopilot.apply.toolbar.exportFormat')}
            className="rounded-l-none border-l border-foreground/20 px-1.5"
          >
            <ChevronDown size={12} />
          </Button>
        </div>
        <ActionMenu items={actions} label={t('autopilot.apply.toolbar.actions')} />
      </div>
    </div>
  );
}
