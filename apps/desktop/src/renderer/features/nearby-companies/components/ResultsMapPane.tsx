import type L from 'leaflet';
import { lazy, Suspense } from 'react';

import type { NearbyCompany } from '@ajh/shared';
import { useTranslation } from '@ajh/translations';
import { ErrorBoundary } from '@ajh/ui';

import type { SubmittedSearch } from '../constants';
import type { Categories } from '../map/categories';
import type { MapPick } from '../map/useMapLayers';

const CompaniesMap = lazy(() => import('./CompaniesMap'));

interface Props {
  search: SubmittedSearch;
  companies: readonly NearbyCompany[];
  categories: Categories;
  hiddenKeys: ReadonlySet<string>;
  hovered: MapPick;
  selected: MapPick;
  visibleCount: number;
  inViewOnly: boolean;
  onSelect: (index: number, from: 'map') => void;
  onHover: (index: number | null, from: 'map') => void;
  onBounds: (bounds: L.LatLngBounds) => void;
  onToggleCategory: (key: string) => void;
  onSearchArea: (lat: number, lon: number) => void;
  onOpenExternal: (url: string) => void;
  onSearchJobs: (name: string) => void;
  onOpenCompany: (name: string) => void;
}

/** The lazy map with its load/failure fallbacks. */
export function ResultsMapPane({ search, companies, ...rest }: Props) {
  const { t } = useTranslation();
  return (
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
          ariaLabel={t('companies.map.label')}
          centerLabel={t('companies.map.center')}
          pinLabel={(c, i) =>
            t('companies.map.pinLabel', { n: i + 1, name: c.name, km: c.distanceKm.toFixed(1) })
          }
          distanceLabel={(c) => t('companies.distanceKm', { km: c.distanceKm.toFixed(1) })}
          {...rest}
        />
      </Suspense>
    </ErrorBoundary>
  );
}
