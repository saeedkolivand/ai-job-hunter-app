import { useId, useRef } from 'react';

import { useTranslation } from '@ajh/translations';
import { Button, cn, Dropdown, NumberField } from '@ajh/ui';

import { makeRovingTabindex } from '@/hooks/use-roving-tabindex';
import { BODY_PT_PRESETS, bodyPresetOf, type BodyPtPreset } from '@/lib/generate';
import {
  DOCUMENT_BODY_PT_MAX,
  DOCUMENT_BODY_PT_MIN,
  DOCUMENT_FONT_FAMILIES,
} from '@/store/preferences-schema';
import { usePreferencesStore } from '@/store/preferences-store';

const DEFAULT_KEY = 'default';
const PRESETS: readonly BodyPtPreset[] = ['small', 'default', 'large'];
const FONT_LABELS: Record<(typeof DOCUMENT_FONT_FAMILIES)[number], string> = {
  calibri: 'Calibri',
  inter: 'Inter',
  'source-serif-4': 'Source Serif 4',
  manrope: 'Manrope',
};
/** Shown in the number box while no size is chosen (template default). */
const NUMBER_PLACEHOLDER_PT = 10;

/**
 * Remembered export font family + body size. Reads/writes the preferences store
 * directly: the export and the preview both read the same values, so they agree.
 * `undefined` ("Template default") sends nothing to the backend.
 */
export function DocumentFontPicker({ className }: { className?: string }) {
  const { t } = useTranslation();
  const fontId = useId();
  const sizeId = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  // NumberField re-emits its value on every blur; only a user edit may turn the unset
  // size ("Template default") into an explicit override.
  const editedRef = useRef(false);
  const fontFamily = usePreferencesStore((s) => s.documentFontFamily);
  const bodyPt = usePreferencesStore((s) => s.documentBodyPt);
  const setFont = usePreferencesStore((s) => s.setDocumentFontFamily);
  const setPt = usePreferencesStore((s) => s.setDocumentBodyPt);

  const preset = bodyPresetOf(bodyPt);
  const options = [
    { value: DEFAULT_KEY, label: t('aiGenerate.documentFontDefault') },
    ...DOCUMENT_FONT_FAMILIES.map((f) => ({ value: f, label: FONT_LABELS[f] })),
  ];

  return (
    <div className={cn('space-y-3', className)}>
      <div className="space-y-2">
        <label htmlFor={fontId} className="text-xs font-medium text-foreground/55">
          {t('aiGenerate.documentFont')}
        </label>
        <Dropdown
          id={fontId}
          options={options}
          value={fontFamily ?? DEFAULT_KEY}
          onChange={(v) =>
            setFont(DOCUMENT_FONT_FAMILIES.find((f) => f === v) /* default → undefined */)
          }
        />
      </div>

      <div className="space-y-2">
        <div id={sizeId} className="text-xs font-medium text-foreground/55">
          {t('aiGenerate.documentSize')}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="radiogroup"
            tabIndex={-1}
            aria-labelledby={sizeId}
            className="flex flex-wrap items-center gap-2"
            onKeyDown={makeRovingTabindex(
              PRESETS,
              preset ?? DEFAULT_KEY,
              (k) => setPt(BODY_PT_PRESETS[k]),
              refs
            )}
          >
            {PRESETS.map((k, i) => {
              const active = preset === k;
              return (
                <Button
                  key={k}
                  ref={(el) => {
                    refs.current[i] = el;
                  }}
                  variant="unstyled"
                  role="radio"
                  aria-checked={active}
                  // A typed custom size selects no preset → keep "Default" tabbable.
                  tabIndex={active || (preset === undefined && k === 'default') ? 0 : -1}
                  onClick={() => setPt(BODY_PT_PRESETS[k])}
                  className={cn(
                    'flex h-7 items-center rounded-full border px-3 text-xs font-medium transition-all focus-visible:ring-2 focus-visible:ring-brand/50',
                    active
                      ? 'border-brand/40 bg-brand/10 text-brand-soft'
                      : 'border-foreground/10 text-foreground/55 hover:text-foreground/80'
                  )}
                >
                  {t(`aiGenerate.documentSize_${k}`)}
                </Button>
              );
            })}
          </div>
          <NumberField
            aria-labelledby={sizeId}
            className="w-20"
            value={bodyPt ?? NUMBER_PLACEHOLDER_PT}
            min={DOCUMENT_BODY_PT_MIN}
            max={DOCUMENT_BODY_PT_MAX}
            step={0.5}
            fallback={NUMBER_PLACEHOLDER_PT}
            // Mid-typing values can be out of range ('1' on the way to '10'); the
            // store would clamp and yank the buffer — only commit in-range values
            // (NumberField re-emits the clamped value on blur).
            onInput={() => {
              editedRef.current = true;
            }}
            onBlur={() => {
              editedRef.current = false;
            }}
            onChange={(n) => {
              if (bodyPt === undefined && !editedRef.current) return; // bare focus + blur
              if (n >= DOCUMENT_BODY_PT_MIN && n <= DOCUMENT_BODY_PT_MAX) setPt(n);
            }}
          />
        </div>
      </div>
    </div>
  );
}
