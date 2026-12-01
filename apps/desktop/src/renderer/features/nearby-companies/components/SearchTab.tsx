import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';

import { useNearbyCompanies, useOpenExternal } from '@/services';

import type { SubmittedSearch } from '../constants';
import { useViewMode } from '../hooks/useViewMode';
import { ResultsPanel } from './ResultsPanel';
import { SearchForm } from './SearchForm';

/** Search tab: form + results. One Overpass query per explicit submit. */
export function SearchTab() {
  const navigate = useNavigate();
  const openExternal = useOpenExternal();
  const [submitted, setSubmitted] = useState<SubmittedSearch | null>(null);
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
    setSubmitted(next);
  };

  return (
    <div className="space-y-6">
      <SearchForm busy={query.isFetching} onSubmit={handleSubmit} />
      <ResultsPanel
        search={submitted}
        companies={query.data}
        isLoading={query.isLoading}
        error={query.error}
        onRetry={() => void query.refetch()}
        view={view}
        onViewChange={setView}
        onOpenExternal={(url) => openExternal.mutate(url)}
        onSearchJobs={(company) => void navigate({ to: '/jobs', search: { company } })}
      />
    </div>
  );
}
