import { cn } from '../../lib/cn';
import { LocationInput, type LocationInputProps } from '../LocationInput';
import { Tag } from '../Tag';

/** One picked place: its display text plus the market code of the picked suggestion. */
export interface LocationTag {
  location: string;
  countryCode?: string;
}

type Suggestion = Parameters<NonNullable<LocationInputProps['onSelectSuggestion']>>[0];

export interface LocationTagInputProps extends Pick<
  LocationInputProps,
  'placeholder' | 'clearLabel' | 'onFetchSuggestions' | 'id'
> {
  value: LocationTag[];
  onChange: (value: LocationTag[]) => void;
  /** Most places allowed; at the cap the picker is disabled. Unlimited when omitted. */
  max?: number;
  disabled?: boolean;
  className?: string;
  /** Accessible name for a chip's remove button, given the chip's label. Default `Remove <label>`. */
  removeLabel?: (label: string) => string;
  /** Chip text. Defaults to `location`; override for a country-only place (empty `location`). */
  labelFor?: (tag: LocationTag) => string;
  /** Fires with the full suggestion (coordinates, country) each time a new place is added. */
  onPick?: (suggestion: Suggestion) => void;
}

/**
 * Several geocoded places as removable chips. Each pick from the (geocode-backed)
 * {@link LocationInput} appends a chip that keeps its `countryCode`; duplicates
 * (case-insensitive) are ignored. The geocoder is injected, as in `LocationInput`.
 */
export function LocationTagInput({
  value,
  onChange,
  max,
  disabled,
  className,
  removeLabel = (label) => `Remove ${label}`,
  labelFor = (tag) => tag.location,
  onPick,
  ...input
}: LocationTagInputProps) {
  const full = max !== undefined && value.length >= max;

  const add = (s: Suggestion) => {
    const location = s.display.trim();
    if (!location || full) return;
    if (value.some((v) => v.location.toLowerCase() === location.toLowerCase())) return;
    onChange([...value, { location, ...(s.countryCode ? { countryCode: s.countryCode } : {}) }]);
    onPick?.(s);
  };

  return (
    <div className={cn('space-y-1.5', className)}>
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {value.map((v, i) => (
            <Tag
              key={`${i}:${v.location}:${v.countryCode ?? ''}`}
              closable
              closeLabel={removeLabel(labelFor(v))}
              onClose={(e) => {
                e.preventDefault();
                if (!disabled) onChange(value.filter((_, j) => j !== i));
              }}
            >
              {labelFor(v)}
            </Tag>
          ))}
        </div>
      )}
      {/* Stays empty: a pick is captured by `onSelectSuggestion` and becomes a chip. */}
      <LocationInput
        {...input}
        value=""
        onChange={() => {}}
        onSelectSuggestion={add}
        disabled={disabled || full}
      />
    </div>
  );
}
