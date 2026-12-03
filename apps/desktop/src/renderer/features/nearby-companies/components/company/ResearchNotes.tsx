import { TEST_IDS } from '@ajh/test-ids';
import { useTranslation } from '@ajh/translations';

import type { ResearchHints } from '../../lib/research';

interface Props {
  hints: ResearchHints;
}

/** The AI hints and the single quiet line for sources that could not be read. */
export function ResearchNotes({ hints }: Props) {
  const { t } = useTranslation();
  const labels = hints.failed.map((area) => t(`companies.company.area_${area}`));
  return (
    <div className="space-y-1 text-xs text-foreground/65">
      {hints.noProvider && (
        <p data-testid={TEST_IDS.companies.researchNoProvider}>
          {t('companies.company.noProvider')}
        </p>
      )}
      {hints.noResume && <p>{t('companies.company.noResume')}</p>}
      {labels.length > 0 && (
        <p data-testid={TEST_IDS.companies.researchPartial}>
          {t('companies.company.partial', { sources: labels.join(', ') })}
        </p>
      )}
    </div>
  );
}
