import type { NearbyCompany } from '@ajh/shared';
import { TEST_IDS } from '@ajh/test-ids';

import type { SubmittedSearch } from '../constants';
import { companyKey } from '../lib/helpers';
import type { Categories } from '../map/categories';
import type { MapPick } from '../map/useMapLayers';
import { CompanyRow } from './CompanyRow';

interface Props {
  search: SubmittedSearch;
  companies: readonly NearbyCompany[];
  /** Indices (into `companies`) to show, in distance order. */
  visible: readonly number[];
  categories: Categories;
  hovered: MapPick;
  selected: MapPick;
  expanded: ReadonlySet<string>;
  onToggleContacts: (key: string) => void;
  onSelect: (index: number) => void;
  onHover: (index: number, on: boolean) => void;
  onOpenExternal: (url: string) => void;
  onSearchJobs: (name: string) => void;
  onOpenCompany: (name: string) => void;
  /** Split view: compact cards (actions revealed on hover/focus/selection, own category). */
  compact?: boolean;
}

/** The result cards. Numbering stays the distance-order position so it matches the map pins. */
export function ResultsList({
  search,
  companies,
  visible,
  categories,
  hovered,
  selected,
  expanded,
  onToggleContacts,
  onSelect,
  onHover,
  onOpenExternal,
  onSearchJobs,
  onOpenCompany,
  compact = false,
}: Props) {
  return (
    <ul data-testid={TEST_IDS.companies.list} className="space-y-2.5">
      {visible.map((i) => {
        const c = companies[i];
        if (!c) return null;
        const key = companyKey(c);
        return (
          <CompanyRow
            key={key}
            rowId={`companies-row-${i}`}
            index={i + 1}
            company={c}
            requested={search.category}
            countryCode={search.countryCode}
            slot={categories.slotOf(c)}
            compact={compact}
            selected={selected.index === i}
            hovered={hovered.index === i}
            onSelect={() => onSelect(i)}
            onHover={(on) => onHover(i, on)}
            expanded={expanded.has(key)}
            onToggleContacts={() => onToggleContacts(key)}
            onOpenExternal={onOpenExternal}
            onSearchJobs={onSearchJobs}
            onOpenCompany={onOpenCompany}
          />
        );
      })}
    </ul>
  );
}
