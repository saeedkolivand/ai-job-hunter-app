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
  type SubmittedSearch,
} from '../constants';

interface Props {
  busy: boolean;
  onSubmit: (search: SubmittedSearch) => void;
}

interface Center {
  lat: number;
  lon: number;
}

const LABEL =
  'mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.18em] text-foreground/55';

/**
 * Location (geocode autocomplete, pre-filled from job preferences), radius,
 * category and submit. A pre-filled location carries no coordinates, so it is
 * resolved through the same geocode service on submit.
 */
export function SearchForm({ busy, onSubmit }: Props) {
  const { t } = useTranslation();
  const geocodeSuggest = useGeocodeSuggest();
  const { data: prefs } = useJobPreferences();
  const [location, setLocation] = useState('');
  const [center, setCenter] = useState<Center | null>(null);
  const [radius, setRadius] = useState(DEFAULT_RADIUS_KM);
  const [category, setCategory] = useState<NearbyCompanyCategory>('software');
  const [unresolved, setUnresolved] = useState(false);

  // One-way prefill from the saved preferred location, never over a typed value.
  const seeded = useRef(false);
  useEffect(() => {
    if (seeded.current || !prefs?.location) return;
    seeded.current = true;
    setLocation((cur) => cur || (prefs.location ?? ''));
  }, [prefs?.location]);

  const submit = async () => {
    if (busy || !location.trim()) return;
    let at = center;
    if (!at) {
      const hit = (await geocodeSuggest(location.trim()).catch(() => [])).find(
        (s) => typeof s.lat === 'number' && typeof s.lon === 'number'
      );
      if (hit && typeof hit.lat === 'number' && typeof hit.lon === 'number') {
        at = { lat: hit.lat, lon: hit.lon };
        setCenter(at);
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
  };

  return (
    <form
      data-testid={TEST_IDS.companies.searchForm}
      aria-label={t('companies.searchForm')}
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
      className="grid grid-cols-1 items-end gap-3 md:grid-cols-[minmax(0,2fr)_8rem_minmax(0,1fr)_auto]"
    >
      <div>
        <label htmlFor="companies-location" className={LABEL}>
          {t('companies.location')}
        </label>
        <LocationInput
          id="companies-location"
          value={location}
          onChange={(v) => {
            setLocation(v);
            setCenter(null);
            setUnresolved(false);
          }}
          onSelectSuggestion={(s) => {
            setLocation(s.display);
            setCenter(
              typeof s.lat === 'number' && typeof s.lon === 'number'
                ? { lat: s.lat, lon: s.lon }
                : null
            );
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
          onChange={setRadius}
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
          onChange={(v) => setCategory(v as NearbyCompanyCategory)}
          options={CATEGORY_IDS.map((id) => ({
            value: id,
            label: t(`companies.categories.${id}`),
          }))}
        />
      </div>
      <Button
        type="submit"
        variant="primary"
        data-testid={TEST_IDS.companies.submit}
        loading={busy}
        disabled={!location.trim()}
      >
        {busy ? t('companies.searching') : t('companies.submit')}
      </Button>
    </form>
  );
}
