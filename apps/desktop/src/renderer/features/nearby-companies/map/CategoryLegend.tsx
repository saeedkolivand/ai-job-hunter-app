import { useTranslation } from '@ajh/translations';
import { Button, cn } from '@ajh/ui';

import { ownCategoryLabel } from '../lib/helpers';
import { type CategoryEntry, OTHER_KEY } from './categories';

interface Props {
  entries: readonly CategoryEntry[];
  hidden: ReadonlySet<string>;
  onToggle: (key: string) => void;
}

/** Legend rows are toggles: they show/hide a category in the list AND on the map. */
export function CategoryLegend({ entries, hidden, onToggle }: Props) {
  const { t } = useTranslation();
  if (entries.length === 0) return null;
  return (
    <div
      className="cm-overlay cm-bl cm-glass cm-legend"
      role="group"
      aria-label={t('companies.map.legendTitle')}
    >
      <h4>{t('companies.map.legendTitle')}</h4>
      {entries.map((e) => {
        const name =
          e.key === OTHER_KEY ? t('companies.map.categoryOther') : ownCategoryLabel(e.key);
        const off = hidden.has(e.key);
        return (
          <Button
            key={e.key}
            variant="unstyled"
            aria-pressed={!off}
            aria-label={t('companies.map.legendToggle', { name, count: e.count })}
            onClick={() => onToggle(e.key)}
            className={cn('cm-legend-row', off && 'is-off')}
          >
            <i aria-hidden="true" className={`cm-dot cm-cat-${e.slot}`} />
            <span className="cm-legend-name">{name}</span>
            <span className="cm-legend-count">{e.count}</span>
          </Button>
        );
      })}
    </div>
  );
}
