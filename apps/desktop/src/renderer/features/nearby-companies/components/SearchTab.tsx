import { useNavigate } from '@tanstack/react-router';

import { useTranslation } from '@ajh/translations';

import { useNearbyCompanies, useOpenExternal } from '@/services';

import type { SearchDraft, SubmittedSearch } from '../constants';
import { useViewMode } from '../hooks/useViewMode';
import { ResultsPanel } from './ResultsPanel';
import { SearchForm } from './SearchForm';

interface Props {
  draft: SearchDraft;
  onDraftChange: (patch: Partial<SearchDraft>) => void;
  submitted: SubmittedSearch | null;
  onSubmitted: (s: SubmittedSearch) => void;
}

/** Search tab: form + results. One Overpass query per explicit submit. */
export function SearchTab({ draft, onDraftChange, submitted, onSubmitted }: Props) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const openExternal = useOpenExternal();
  const [view, setView] = useViewMode();
  const query = useNearbyCompanies(
    submitted && {
      lat: submitted.lat,
      lon: submitted.lon,
      radiusKm: submitted.radiusKm,
      category: submitted.category,
    }
  );

  const handleSubmit = (next: SubmittedSearch) => {
    // Re-submitting the identical search is an explicit "run it again".
    if (
      submitted &&
      submitted.lat === next.lat &&
      submitted.lon === next.lon &&
      submitted.radiusKm === next.radiusKm &&
      submitted.category === next.category
    ) {
      void query.refetch();
    }
    onSubmitted(next);
  };

  // "Search this area": same radius and category, centred on where the map is now.
  const handleSearchArea = (lat: number, lon: number) => {
    if (!submitted) return;
    handleSubmit({
      lat,
      lon,
      radiusKm: submitted.radiusKm,
      category: submitted.category,
      label: t('companies.map.areaLabel'),
      // The old centre's country does not apply to the new one; omitted until it is known.
    });
  };

  return (
    <div className="space-y-6">
      <SearchForm
        draft={draft}
        onDraftChange={onDraftChange}
        busy={query.isFetching}
        onSubmit={handleSubmit}
      />
      <ResultsPanel
        search={submitted}
        companies={query.data?.companies}
        limited={query.data?.limited ?? false}
        isLoading={query.isLoading}
        error={query.error}
        onRetry={() => void query.refetch()}
        view={view}
        onViewChange={setView}
        onOpenExternal={(url) => openExternal.mutate(url)}
        onSearchArea={handleSearchArea}
        onSearchJobs={(company) => void navigate({ to: '/jobs', search: { company } })}
        onOpenCompany={(name) => void navigate({ to: '/companies/name/$name', params: { name } })}
      />
    </div>
  );
}
