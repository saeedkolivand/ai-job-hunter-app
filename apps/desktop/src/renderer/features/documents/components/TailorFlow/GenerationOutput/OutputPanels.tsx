import type { ReactNode } from 'react';

import { useTranslation } from '@ajh/translations';

import { GenerationScoreStrip } from '../GenerationScoreStrip';
import { OutputOptionStrips } from './OutputOptionStrips';
import { panelId, type PanelKey } from './useOutputPanels';

type StripProps = React.ComponentProps<typeof OutputOptionStrips>;

interface OutputPanelsProps extends Omit<StripProps, 'resumeInRun' | 'docType'> {
  open: Record<PanelKey, boolean>;
  hasResumeTab: boolean;
  resumeId?: string;
  scoreSnapshot: string;
  reviewNotices: { id: string; node: ReactNode }[];
}

function Panel({
  panel,
  label,
  children,
}: {
  panel: PanelKey;
  label: string;
  children: ReactNode;
}) {
  return (
    <section
      id={panelId(panel)}
      aria-label={label}
      className="shrink-0 border-b border-foreground/[0.06]"
    >
      {children}
    </section>
  );
}

/**
 * The collapsible panels under the toolbar — Score, Review, Customize — each
 * mounted only while open (so a toggle's `aria-controls` never points at DOM
 * that is not there). Any number may be open at once.
 */
export function OutputPanels({
  open,
  hasResumeTab,
  resumeId,
  scoreSnapshot,
  reviewNotices,
  ...strips
}: OutputPanelsProps) {
  const { t } = useTranslation();
  const docType = strips.activeOut === 'resume' ? 'resume' : 'cover-letter';
  return (
    <>
      {open.score && strips.activeOut === 'resume' && (
        <Panel panel="score" label={t('autopilot.apply.toolbar.scorePanel')}>
          <div className="px-3 py-2">
            <GenerationScoreStrip resumeId={resumeId} jobDesc={scoreSnapshot} />
          </div>
        </Panel>
      )}
      {open.review && reviewNotices.length > 0 && (
        <Panel panel="review" label={t('autopilot.apply.toolbar.reviewPanel')}>
          <div className="flex flex-col gap-2 px-3 py-2">
            {reviewNotices.map((n) => (
              <div key={n.id}>{n.node}</div>
            ))}
          </div>
        </Panel>
      )}
      {open.customize && (
        <Panel panel="customize" label={t('autopilot.apply.toolbar.customize')}>
          <OutputOptionStrips {...strips} resumeInRun={hasResumeTab} docType={docType} />
        </Panel>
      )}
    </>
  );
}
