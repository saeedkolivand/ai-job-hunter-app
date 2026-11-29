import { TrendingUp } from 'lucide-react';

import type { InsightsOutcomeGroup } from '@ajh/shared';
import { useTranslation } from '@ajh/translations';
import { CardSkeleton, EmptyState, ErrorState, RefreshButton } from '@ajh/ui';

import { PageShell } from '@/components/layout/PageShell';
import { useFormatRelativeTime } from '@/hooks/use-format-relative-time';
import { useInsightsOutcomes } from '@/services';

import { headlineOf } from '../../lib/insights';
import { takeawayOf } from '../../lib/takeaway';
import { Breakdowns } from './Breakdowns';
import { Headline } from './Headline';
import { SkillGaps } from './SkillGaps';
import { SummaryCards } from './SummaryCards';
import { VolumeNudge } from './VolumeNudge';

function Insights({ groups }: { groups: InsightsOutcomeGroup[] }) {
  const { takeaway, rest } = takeawayOf(groups);
  return (
    <>
      <Headline headline={headlineOf(groups)} takeaway={takeaway} />
      <SummaryCards items={rest.slice(0, 3)} />
    </>
  );
}

function InsightsPage() {
  const { t } = useTranslation();
  const formatRelative = useFormatRelativeTime(t, 'resumes.relativeTime');
  const { data, isLoading, isError, refetch } = useInsightsOutcomes();
  const refresh = () => void refetch();

  return (
    <PageShell
      title={t('insights.title')}
      subtitle={
        data ? t('insights.updated', { time: formatRelative(data.generatedAt) }) : undefined
      }
      actions={
        data ? (
          <RefreshButton onRefresh={refresh}>{t('insights.refresh')}</RefreshButton>
        ) : undefined
      }
    >
      {data ? (
        <div className="space-y-5">
          {isError && (
            <p role="status" className="text-[12px] text-foreground/80">
              {t('insights.stale')}
            </p>
          )}
          {data.nudge && <VolumeNudge nudge={data.nudge} />}
          {data.groups.length === 0 ? (
            <EmptyState
              icon={TrendingUp}
              title={t('insights.empty.title')}
              description={t('insights.empty.description')}
            />
          ) : (
            <Insights groups={data.groups} />
          )}
          <SkillGaps skillGaps={data.skillGaps} />
          {data.groups.length > 0 && <Breakdowns groups={data.groups} />}
        </div>
      ) : isLoading ? (
        <div className="space-y-3">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : (
        <ErrorState
          title={t('insights.errorTitle')}
          description={t('insights.errorDescription')}
          onRetry={refresh}
        />
      )}
    </PageShell>
  );
}

export { InsightsPage };
