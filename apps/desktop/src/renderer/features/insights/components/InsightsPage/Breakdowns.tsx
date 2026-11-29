import type { InsightsOutcomeGroup } from '@ajh/shared';
import { useTranslation } from '@ajh/translations';

import { DIMENSIONS, groupsOf } from '../../lib/insights';
import { DimensionSection } from './DimensionSection';
import { Disclosure } from './Disclosure';

/** Every dimension's bars and counts, hidden until asked for. */
export function Breakdowns({ groups }: { groups: readonly InsightsOutcomeGroup[] }) {
  const { t } = useTranslation();
  return (
    <Disclosure label={t('insights.breakdowns.show')} hideLabel={t('insights.breakdowns.hide')}>
      <div className="space-y-5">
        {DIMENSIONS.map((dimension) => {
          const rows = groupsOf(groups, dimension);
          return rows.length > 0 ? (
            <DimensionSection key={dimension} dimension={dimension} groups={rows} />
          ) : null;
        })}
        <p className="text-[12px] text-foreground/70">{t('insights.headline.definition')}</p>
      </div>
    </Disclosure>
  );
}
