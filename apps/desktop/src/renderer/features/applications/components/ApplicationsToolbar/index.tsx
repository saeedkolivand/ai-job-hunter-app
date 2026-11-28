import { ArrowDownWideNarrow, LayoutGrid, List, Plus, Search } from 'lucide-react';

import { useTranslation } from '@ajh/translations';
import { Button, Dropdown, Input, SegmentedControl } from '@ajh/ui';

import { APPLICATION_VIEWS, type ApplicationView } from '@/features/applications/lib/board';
import { APPLICATION_SORTS, type ApplicationSort } from '@/features/applications/lib/pipeline';

interface ApplicationsToolbarProps {
  filter: string;
  sort: ApplicationSort;
  view: ApplicationView;
  onChange: (patch: { filter?: string; sort?: string; view?: string }) => void;
  onTrack: () => void;
}

const VIEW_ICONS = { list: List, board: LayoutGrid } as const;

/** Header controls of the Applications page: filter, view toggle, sort, track. */
export function ApplicationsToolbar({
  filter,
  sort,
  view,
  onChange,
  onTrack,
}: ApplicationsToolbarProps) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Input
        prefix={<Search size={12} />}
        value={filter}
        onChange={(e) => onChange({ filter: e.target.value })}
        placeholder={t('applications.filterPlaceholder')}
        className="w-40 text-foreground/75 placeholder:text-foreground/30"
        variant="default"
        wrapperClassName="h-8"
        allowClear
      />
      <SegmentedControl<ApplicationView>
        ariaLabel={t('applications.view.label')}
        size="sm"
        options={APPLICATION_VIEWS.map((v) => ({
          value: v,
          label: t(`applications.view.${v}` as const),
          icon: VIEW_ICONS[v],
        }))}
        value={view}
        onChange={(value) => onChange({ view: value })}
      />
      {/* `role="group"` + aria-label rather than a <label for>: a <label> pointing
          at the Dropdown's <button> would REPLACE its accessible name (the current
          sort) instead of adding context to it. */}
      <div role="group" aria-label={t('applications.sort.label')} className="w-44">
        <Dropdown
          options={APPLICATION_SORTS.map((s) => ({
            value: s,
            label: t(`applications.sort.${s}` as const),
          }))}
          value={sort}
          onChange={(value) => onChange({ sort: value })}
          icon={<ArrowDownWideNarrow size={12} />}
        />
      </div>
      <Button variant="primary" onClick={onTrack}>
        <Plus size={12} />
        {t('applications.trackButton')}
      </Button>
    </div>
  );
}
