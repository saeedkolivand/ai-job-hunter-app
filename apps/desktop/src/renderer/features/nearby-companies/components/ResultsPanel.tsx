import type L from 'leaflet';
import { Building2, List, Map as MapIcon, Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

import type { NearbyCompany } from '@ajh/shared';
import { TEST_IDS } from '@ajh/test-ids';
import { useTranslation } from '@ajh/translations';
import { EmptyState, ErrorState, RowSkeleton, SegmentedControl, Switch } from '@ajh/ui';

import type { SubmittedSearch, ViewMode } from '../constants';
import { useFitHeight } from '../hooks/useFitHeight';
import { useSplitWidth } from '../hooks/useMapPrefs';
import { isOverpassBusy } from '../lib/helpers';
import { prefersReducedMotion } from '../lib/reduced-motion';
import { buildCategories } from '../map/categories';
import type { MapPick } from '../map/useMapLayers';
import { ResultsList } from './ResultsList';
import { ResultsMapPane } from './ResultsMapPane';
import { SearchProgress } from './SearchProgress';
import { SplitDivider } from './SplitDivider';

const NONE: MapPick = { index: null, from: 'list' };

interface Props {
  search: SubmittedSearch | null;
  companies: NearbyCompany[] | undefined;
  /** Photon served a reduced fallback (Overpass failed). */
  limited?: boolean;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
  view: ViewMode;
  onViewChange: (view: ViewMode) => void;
  onOpenExternal: (url: string) => void;
  onSearchJobs: (name: string) => void;
  onOpenCompany: (name: string) => void;
  /** Re-run the search centred on the map's current centre (same radius and category). */
  onSearchArea: (lat: number, lon: number) => void;
}

/** Results area of the Search tab: idle / loading / error / empty / list or split list + map. */
export function ResultsPanel({
  search,
  companies,
  limited = false,
  isLoading,
  error,
  onRetry,
  view,
  onViewChange,
  onOpenExternal,
  onSearchJobs,
  onOpenCompany,
  onSearchArea,
}: Props) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<MapPick>(NONE);
  const [hovered, setHovered] = useState<MapPick>(NONE);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const [hiddenKeys, setHiddenKeys] = useState<ReadonlySet<string>>(new Set());
  const [inViewOnly, setInViewOnly] = useState(false);
  // Bounds live in state only while "only in view" is on, so panning does not re-render the list.
  const [bounds, setBounds] = useState<L.LatLngBounds | null>(null);
  const latestBounds = useRef<L.LatLngBounds | null>(null);
  const splitBox = useRef<HTMLDivElement>(null);
  const [splitWidth, setSplitWidth, resetSplitWidth] = useSplitWidth();
  const categories = useMemo(() => buildCategories(companies ?? []), [companies]);

  // A fresh result set invalidates the previous selection and legend filters.
  useEffect(() => {
    setSelected(NONE);
    setHovered(NONE);
    setHiddenKeys(new Set());
  }, [companies]);

  const listBox = useRef<HTMLDivElement>(null);
  const fitHeight = useFitHeight(splitBox, view === 'map', companies);

  // Pin CLICK -> centre its card in the list scroller. Pin hover never scrolls the list.
  // Only the list box scrolls (scrollIntoView would move the whole page off the map).
  const scrollToCard = (index: number | null) => {
    const box = listBox.current;
    const row = index === null ? null : document.getElementById(`companies-row-${index}`);
    if (!box || !row) return;
    const top0 = Math.max(0, row.offsetTop - (box.clientHeight - row.offsetHeight) / 2);
    if (box.scrollTo)
      box.scrollTo({ top: top0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    else box.scrollTop = top0;
  };
  useEffect(() => {
    if (view === 'map' && selected.from === 'map') scrollToCard(selected.index);
  }, [selected, view]);

  const filtering = view === 'map';
  const visible = useMemo(() => {
    const out: number[] = [];
    (companies ?? []).forEach((c, i) => {
      if (filtering && hiddenKeys.has(categories.keyOf(c))) return;
      if (filtering && inViewOnly && bounds && !bounds.contains([c.lat, c.lon])) return;
      out.push(i);
    });
    return out;
  }, [companies, categories, filtering, hiddenKeys, inViewOnly, bounds]);

  if (!search) {
    return (
      <EmptyState
        icon={Building2}
        title={t('companies.idleTitle')}
        description={t('companies.idleDescription')}
      />
    );
  }
  if (isLoading) {
    return (
      <div className="space-y-3">
        <SearchProgress place={search.label} />
        <div aria-hidden="true" className="space-y-2">
          {[0, 1, 2].map((i) => (
            <RowSkeleton key={i} />
          ))}
        </div>
      </div>
    );
  }
  if (error) {
    return (
      <div data-testid={TEST_IDS.companies.error}>
        <ErrorState
          title={t('companies.errorTitle')}
          description={
            isOverpassBusy(error) ? t('companies.errorBusy') : t('companies.errorGeneric')
          }
          onRetry={onRetry}
        />
      </div>
    );
  }
  // Shown on every successful limited result, empty included, so a reduced
  // fallback search is never mistaken for a full one.
  const notice = limited && (
    <p
      role="status"
      data-testid={TEST_IDS.companies.limitedNotice}
      className="text-[11px] text-foreground/55"
    >
      {t('companies.limitedNotice')}
    </p>
  );

  if (!companies || companies.length === 0) {
    return (
      <div data-testid={TEST_IDS.companies.empty} className="space-y-3">
        {notice}
        <EmptyState
          icon={Search}
          title={t('companies.emptyTitle')}
          description={t('companies.emptyDescription')}
        />
      </div>
    );
  }

  const toggle = (key: string) =>
    setExpanded((cur) => {
      const next = new Set(cur);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  const toggleCategory = (key: string) =>
    setHiddenKeys((cur) => {
      const next = new Set(cur);
      if (!next.delete(key)) next.add(key);
      return next;
    });

  const list = (
    <ResultsList
      search={search}
      companies={companies}
      visible={visible}
      categories={categories}
      hovered={hovered}
      selected={selected}
      expanded={expanded}
      onToggleContacts={toggle}
      onSelect={(i) => setSelected({ index: i, from: 'list' })}
      onHover={(i, on) => setHovered(on ? { index: i, from: 'list' } : NONE)}
      onOpenExternal={onOpenExternal}
      onSearchJobs={onSearchJobs}
      onOpenCompany={onOpenCompany}
      compact={view === 'map'}
    />
  );

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-foreground/70">
          {t('companies.summary', {
            count: companies.length,
            radius: search.radiusKm,
            place: search.label,
            category: t(`companies.categories.${search.category}`),
          })}
        </p>
        <p role="status" className="sr-only">
          {t('companies.found', { count: companies.length })}
        </p>
        <div data-testid={TEST_IDS.companies.viewToggle}>
          <SegmentedControl<ViewMode>
            ariaLabel={t('companies.viewLabel')}
            size="md"
            tone="brand"
            value={view}
            onChange={onViewChange}
            options={[
              { value: 'list', label: t('companies.viewList'), icon: List },
              { value: 'map', label: t('companies.viewMap'), icon: MapIcon },
            ]}
          />
        </div>
      </div>

      {notice}

      {view === 'list' ? (
        list
      ) : (
        <div
          ref={splitBox}
          style={
            {
              '--cm-list-w': `${splitWidth}px`,
              '--cm-split-h': fitHeight ? `${fitHeight}px` : '40rem',
            } as React.CSSProperties
          }
          className="flex flex-col gap-3 lg:h-[var(--cm-split-h)] lg:flex-row lg:gap-0"
        >
          <div className="flex min-h-0 flex-col gap-2 lg:w-[var(--cm-list-w)] lg:min-w-0 lg:max-w-[calc(100%-18rem)] lg:shrink">
            <Switch
              size="sm"
              label={t('companies.map.onlyInView')}
              checked={inViewOnly}
              onCheckedChange={(on) => {
                setInViewOnly(on);
                setBounds(on ? latestBounds.current : null);
              }}
            />
            <div
              ref={listBox}
              className="relative max-h-[28rem] min-h-0 flex-1 overflow-y-auto p-1 pb-6 lg:max-h-none"
            >
              {visible.length === 0 ? (
                <p role="status" className="px-2 py-6 text-center text-sm text-foreground/60">
                  {t('companies.map.noneVisible')}
                </p>
              ) : (
                list
              )}
            </div>
          </div>
          <SplitDivider
            width={splitWidth}
            label={t('companies.map.resize')}
            onChange={setSplitWidth}
            onReset={resetSplitWidth}
          />
          <div className="order-first h-[22rem] lg:order-none lg:h-auto lg:min-w-0 lg:flex-1">
            <ResultsMapPane
              search={search}
              companies={companies}
              categories={categories}
              hiddenKeys={hiddenKeys}
              hovered={hovered}
              selected={selected}
              visibleCount={visible.length}
              inViewOnly={inViewOnly}
              onSelect={(i, from) => setSelected({ index: i, from })}
              onHover={(i, from) => setHovered(i === null ? NONE : { index: i, from })}
              onBounds={(b) => {
                latestBounds.current = b;
                if (inViewOnly) setBounds(b);
              }}
              onToggleCategory={toggleCategory}
              onSearchArea={onSearchArea}
              onOpenExternal={onOpenExternal}
              onSearchJobs={onSearchJobs}
              onOpenCompany={onOpenCompany}
            />
          </div>
        </div>
      )}
    </div>
  );
}
