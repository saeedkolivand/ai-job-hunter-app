import { Building2, List, Map as MapIcon, Search } from 'lucide-react';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';

import type { NearbyCompany } from '@ajh/shared';
import { TEST_IDS } from '@ajh/test-ids';
import { useTranslation } from '@ajh/translations';
import {
  Button,
  EmptyState,
  ErrorBoundary,
  ErrorState,
  RowSkeleton,
  SegmentedControl,
} from '@ajh/ui';

import type { SubmittedSearch, ViewMode } from '../constants';
import { companyKey, isOverpassBusy } from '../lib/helpers';
import { CompanyRow } from './CompanyRow';
import { SearchProgress } from './SearchProgress';

const CompaniesMap = lazy(() => import('./CompaniesMap'));

const OSM_COPYRIGHT_URL = 'https://www.openstreetmap.org/copyright';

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
}

/** Results area of the Search tab: idle / loading / error / empty / list (+ map). */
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
}: Props) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<number | null>(null);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());

  // A fresh result set invalidates the previous selection.
  useEffect(() => setSelected(null), [companies]);

  const listBox = useRef<HTMLDivElement>(null);

  // Pin click -> scroll the matching row into view. In map view only the capped
  // list box scrolls: scrollIntoView would move the whole page off the map.
  useEffect(() => {
    if (selected === null) return;
    const row = document.getElementById(`companies-row-${selected}`);
    if (view === 'map' && listBox.current && row) listBox.current.scrollTop = row.offsetTop;
    else row?.scrollIntoView?.({ block: 'nearest' });
  }, [selected, view]);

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

      {view === 'map' && (
        <div className="space-y-1">
          <ErrorBoundary
            fallback={() => (
              <p role="alert" className="text-xs text-foreground/60">
                {t('companies.map.loadFailed')}
              </p>
            )}
          >
            <Suspense
              fallback={
                <p role="status" className="text-xs text-foreground/60">
                  {t('companies.map.loading')}
                </p>
              }
            >
              <CompaniesMap
                center={{ lat: search.lat, lon: search.lon }}
                radiusKm={search.radiusKm}
                companies={companies}
                selectedIndex={selected}
                onSelect={setSelected}
                ariaLabel={t('companies.map.label')}
                centerLabel={t('companies.map.center')}
                pinLabel={(c, i) =>
                  t('companies.map.pinLabel', {
                    n: i + 1,
                    name: c.name,
                    km: c.distanceKm.toFixed(1),
                  })
                }
                distanceLabel={(c) => t('companies.distanceKm', { km: c.distanceKm.toFixed(1) })}
              />
            </Suspense>
          </ErrorBoundary>
          <p className="text-[11px] text-foreground/55">
            <Button
              variant="unstyled"
              onClick={() => onOpenExternal(OSM_COPYRIGHT_URL)}
              className="underline underline-offset-2 hover:text-foreground/80"
            >
              © {t('companies.map.attribution')}
            </Button>
          </p>
        </div>
      )}

      <div
        ref={listBox}
        className={view === 'map' ? 'relative max-h-[28rem] overflow-y-auto' : undefined}
      >
        <ul data-testid={TEST_IDS.companies.list} className="space-y-2">
          {companies.map((c, i) => {
            const key = companyKey(c);
            return (
              <CompanyRow
                key={key}
                rowId={`companies-row-${i}`}
                index={i + 1}
                company={c}
                requested={search.category}
                countryCode={search.countryCode}
                highlighted={selected === i}
                onSelect={() => setSelected(i)}
                expanded={expanded.has(key)}
                onToggleContacts={() => toggle(key)}
                onOpenExternal={onOpenExternal}
                onSearchJobs={onSearchJobs}
              />
            );
          })}
        </ul>
      </div>
    </div>
  );
}
