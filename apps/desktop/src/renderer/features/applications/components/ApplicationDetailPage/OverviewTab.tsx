import { useState } from 'react';

import type { Application, StatusEvent } from '@ajh/shared';
import { useTranslation } from '@ajh/translations';
import { Button, GlassCard, TextArea } from '@ajh/ui';

import type { nextActionLabel } from '@/features/applications/lib/stale';

import { formatEventDate, isProvisionalEvent } from './detail-format';
import type { NextStepCopy } from './next-step-copy';
import { NextStepCard } from './NextStepCard';
import { OverviewFacts } from './OverviewFacts';
import { TimelineTab } from './TimelineTab';
import type { OverviewFields } from './useOverviewFields';

const RECENT_COUNT = 3;

interface Props {
  application: Application;
  events: StatusEvent[];
  fields: OverviewFields;
  nextState: ReturnType<typeof nextActionLabel>;
  copy: NextStepCopy;
  onNextStep: () => void;
  onNotePrompt: (status: string, changed: boolean) => void;
  matchLevel: string | null;
  focusFollowUp: number;
}

/**
 * Overview, the page home: the Next step, notes and the latest activity on the left,
 * key facts on the right (wraps to one column when narrow).
 */
export function OverviewTab({
  application,
  events,
  fields,
  nextState,
  copy,
  onNextStep,
  onNotePrompt,
  matchLevel,
  focusFollowUp,
}: Props) {
  const { t } = useTranslation();
  // An unconfirmed (email-derived) event needs its Accept / Reject controls, which live in
  // the full timeline: open it by default then, until the user chooses otherwise.
  const hasProvisional = events.some(isProvisionalEvent);
  const [timelineChoice, setTimelineChoice] = useState<boolean | null>(null);
  // Latch the auto-open: accepting the last provisional event must not collapse the
  // timeline under the focus TimelineTab moves to its heading.
  if (hasProvisional && timelineChoice === null) setTimelineChoice(true);
  const showTimeline = timelineChoice ?? hasProvisional;
  const recent = [...events]
    .sort((a, b) => b.at - a.at || b.eventId - a.eventId)
    .slice(0, RECENT_COUNT);
  const statusLabel = (status: string) =>
    status ? t(`applications.status.${status}` as const) : t('applications.detail.created');

  return (
    <div className="h-full overflow-y-auto px-6 py-5">
      <div className="flex flex-wrap gap-5">
        <div className="min-w-0 space-y-5" style={{ flex: '999 1 560px' }}>
          <NextStepCard copy={copy} onAction={onNextStep} />

          <GlassCard className="space-y-3">
            <label htmlFor="appdetail-notes" className="text-lg font-semibold text-foreground/90">
              {t('applications.detail.notesLabel')}
            </label>
            <TextArea
              id="appdetail-notes"
              variant="glass"
              rows={4}
              className="!shadow-none"
              placeholder={t('applications.detail.notesPlaceholder')}
              value={fields.notes.value}
              onChange={(e) => fields.notes.onChange(e.target.value)}
              onBlur={fields.notes.onBlur}
            />
          </GlassCard>

          <GlassCard className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground/90">
              {t('applications.detail.overview.recent')}
            </h2>
            {showTimeline ? null : recent.length === 0 ? (
              <p className="text-sm text-foreground/70">{t('applications.detail.timelineEmpty')}</p>
            ) : (
              <ul className="m-0 list-none space-y-2 p-0">
                {recent.map((e) => (
                  <li key={e.eventId} className="flex items-baseline gap-3 text-base">
                    <span className="w-28 shrink-0 text-sm text-foreground/70">
                      {formatEventDate(e.at)}
                    </span>
                    <span className="text-foreground/90">{statusLabel(e.toStatus)}</span>
                    {isProvisionalEvent(e) && (
                      <span className="rounded-full bg-foreground/[0.06] px-2 py-0.5 text-xs text-foreground/70">
                        {t('applications.detail.timeline.provisionalBadge')}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <Button
              variant="ghost"
              size="sm"
              aria-expanded={showTimeline}
              aria-controls={showTimeline ? 'appdetail-full-timeline' : undefined}
              onClick={() => setTimelineChoice(!showTimeline)}
            >
              {showTimeline
                ? t('applications.detail.overview.hideTimeline')
                : t('applications.detail.overview.seeTimeline')}
            </Button>
            {showTimeline && (
              <div id="appdetail-full-timeline">
                <TimelineTab
                  application={application}
                  events={events}
                  onNotePrompt={onNotePrompt}
                  embedded
                />
              </div>
            )}
          </GlassCard>
        </div>

        <div className="min-w-0" style={{ flex: '1 1 280px' }}>
          <OverviewFacts
            application={application}
            fields={fields}
            nextState={nextState}
            matchLevel={matchLevel}
            focusFollowUp={focusFollowUp}
          />
        </div>
      </div>
    </div>
  );
}
