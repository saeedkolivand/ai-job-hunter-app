import { useEffect, useRef, useState } from 'react';

import type { NearbyCompanyCategory } from '@ajh/shared';
import { TEST_IDS } from '@ajh/test-ids';
import { useTranslation } from '@ajh/translations';
import { Button, Dropdown, LocationInput, NumberField } from '@ajh/ui';

import { useGeocodeSuggest, useJobPreferences } from '@/services';

import {
  CATEGORY_IDS,
  DEFAULT_RADIUS_KM,
  MAX_RADIUS_KM,
  MIN_RADIUS_KM,
  type SearchDraft,
  type SubmittedSearch,
} from '../constants';

interface Props {
  draft: SearchDraft;
  onDraftChange: (patch: Partial<SearchDraft>) => void;
  busy: boolean;
  onSubmit: (search: SubmittedSearch) => void;
}

const LABEL =
  'mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.18em] text-foreground/55';

/**
 * Location (geocode autocomplete, pre-filled from job preferences), radius,
 * category and submit. A pre-filled location carries no coordinates, so it is
 * resolved through the same geocode service on submit.
 */
export function SearchForm({ draft, onDraftChange, busy, onSubmit }: Props) {
  const { t } = useTranslation();
  const geocodeSuggest = useGeocodeSuggest();
  const { data: prefs } = useJobPreferences();
  const { location, center, radius, category } = draft;
  const [unresolved, setUnresolved] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  // Bumped on every location edit and submit: a geocode that finishes under an older id is stale.
  const requestId = useRef(0);
  // The draft lives in a store that outlives this form: a geocode still pending at unmount must not write it.
  useEffect(() => () => void requestId.current++, []);

  // One-way prefill from the saved preferred location, never over a typed value.
  const seeded = useRef(false);
  useEffect(() => {
    if (seeded.current || !prefs?.location) return;
    seeded.current = true;
    if (!location) onDraftChange({ location: prefs.location });
  }, [prefs?.location, location, onDraftChange]);

  const submit = async () => {
    if (busy || submitting || !location.trim()) return;
    const id = ++requestId.current;
    setSubmitting(true);
    try {
      let at = center;
      if (!at) {
        const hit = (await geocodeSuggest(location.trim()).catch(() => [])).find(
          (s) => typeof s.lat === 'number' && typeof s.lon === 'number'
        );
        // The location was edited while geocoding: this answer is for text no longer shown.
        if (id !== requestId.current) return;
        if (hit && typeof hit.lat === 'number' && typeof hit.lon === 'number') {
          at = { lat: hit.lat, lon: hit.lon, countryCode: hit.countryCode ?? undefined };
          onDraftChange({ center: at });
        }
      }
      setUnresolved(!at);
      if (!at) return;
      onSubmit({
        ...at,
        radiusKm: Math.min(MAX_RADIUS_KM, Math.max(MIN_RADIUS_KM, radius)),
        category,
        label: location.trim(),
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      data-testid={TEST_IDS.companies.searchForm}
      aria-label={t('companies.searchForm')}
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
      className="grid grid-cols-[8rem_minmax(0,1fr)_auto] items-end gap-3 xl:grid-cols-[minmax(0,2fr)_8rem_minmax(0,1fr)_auto]"
    >
      <div className="col-span-3 xl:col-span-1">
        <label htmlFor="companies-location" className={LABEL}>
          {t('companies.location')}
        </label>
        <LocationInput
          id="companies-location"
          value={location}
          onChange={(v) => {
            requestId.current++;
            onDraftChange({ location: v, center: null });
            setUnresolved(false);
          }}
          onSelectSuggestion={(s) => {
            requestId.current++;
            onDraftChange({
              location: s.display,
              center:
                typeof s.lat === 'number' && typeof s.lon === 'number'
                  ? { lat: s.lat, lon: s.lon, countryCode: s.countryCode ?? undefined }
                  : null,
            });
            setUnresolved(false);
          }}
          placeholder={t('companies.locationPlaceholder')}
          clearLabel={t('common.clearLocation')}
          onFetchSuggestions={geocodeSuggest}
        />
        {unresolved && (
          <p role="alert" className="mt-1 text-[11px] text-amber-400/80">
            {t('companies.pickLocation')}
          </p>
        )}
      </div>
      <div>
        <label htmlFor="companies-radius" className={LABEL}>
          {t('companies.radius')}
        </label>
        <NumberField
          id="companies-radius"
          data-testid={TEST_IDS.companies.radius}
          value={radius}
          onChange={(v) => onDraftChange({ radius: v })}
          min={MIN_RADIUS_KM}
          max={MAX_RADIUS_KM}
          step={1}
          fallback={DEFAULT_RADIUS_KM}
        />
      </div>
      <div>
        <label htmlFor="companies-category" className={LABEL}>
          {t('companies.category')}
        </label>
        <Dropdown
          id="companies-category"
          value={category}
          onChange={(v) => onDraftChange({ category: v as NearbyCompanyCategory })}
          options={CATEGORY_IDS.map((id) => ({
            value: id,
            label: t(`companies.categories.${id}`),
          }))}
        />
      </div>
      <Button
        type="submit"
        variant="primary"
        className="min-w-[7.5rem]"
        data-testid={TEST_IDS.companies.submit}
        loading={busy || submitting}
        disabled={!location.trim()}
      >
        {busy || submitting ? t('companies.searching') : t('companies.submit')}
      </Button>
    </form>
  );
}
