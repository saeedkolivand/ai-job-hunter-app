import { useId } from 'react';

import { useTranslation } from '@ajh/translations';
import { Dropdown } from '@ajh/ui';

import { OUTPUT_LANGUAGES } from '@/lib/generate/locales';
import { OUTPUT_LANGUAGE_AUTO } from '@/lib/generate/outputLanguage';
import { useOutputLanguage, usePreferencesStore } from '@/store/preferences-store';

/**
 * "Output language" picker shared by AI Generate and the Documents tailor flow: the
 * language generated résumés and cover letters are written in. "Match job ad" (the
 * default) follows the ad; any other choice is remembered across sessions.
 */
export function OutputLanguageSelect() {
  const { t } = useTranslation();
  const id = useId();
  const value = useOutputLanguage();
  const setOutputLanguage = usePreferencesStore((s) => s.setOutputLanguage);
  const options = [
    { value: OUTPUT_LANGUAGE_AUTO, label: t('outputLanguage.auto') },
    ...OUTPUT_LANGUAGES.map(({ code, endonym }) => ({ value: code, label: endonym })),
  ];

  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.18em] text-foreground/55"
      >
        {t('outputLanguage.label')}
      </label>
      <Dropdown
        id={id}
        options={options}
        value={options.some((o) => o.value === value) ? value : OUTPUT_LANGUAGE_AUTO}
        onChange={setOutputLanguage}
      />
      <p className="mt-1 text-[10px] leading-relaxed text-foreground/35">
        {t('outputLanguage.hint')}
      </p>
    </div>
  );
}
