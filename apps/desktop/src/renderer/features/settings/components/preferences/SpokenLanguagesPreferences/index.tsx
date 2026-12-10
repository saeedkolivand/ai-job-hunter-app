import { Languages, X } from 'lucide-react';
import { useState } from 'react';

import { useTranslation } from '@ajh/translations';
import { Button, Dropdown, GlassCard } from '@ajh/ui';

import { SPOKEN_LANGUAGE_CODES } from '@/constants/spoken-languages';
import { useLanguageNames } from '@/hooks/use-language-names';
import { useJobPreferences, useSetJobPreferences } from '@/services';

/**
 * Editor for `speaksLanguages` (#1682): jobs requiring a language outside this
 * list are folded in job lists and left out of Best matches. Empty = filter off.
 * `jobPreferences.set` merges, so only the changed key is sent.
 */
export function SpokenLanguagesPreferences() {
  const { t } = useTranslation();
  const { name } = useLanguageNames();
  const { data: jobPrefs } = useJobPreferences();
  const setJobPreferences = useSetJobPreferences();
  const selected = jobPrefs?.speaksLanguages ?? [];

  const [failed, setFailed] = useState(false);
  // The mutation stays pending until the preferences refetch settles, so a second edit can never
  // be composed against the stale list and drop the first one.
  const busy = setJobPreferences.isPending;

  // Guard the pre-load window so a write never replaces a list the user can't see yet.
  const save = async (speaksLanguages: string[]) => {
    if (!jobPrefs || busy) return;
    setFailed(false);
    try {
      // The command resolves `{ error }` on a store failure instead of rejecting.
      const res: unknown = await setJobPreferences.mutateAsync({ speaksLanguages });
      if (res && typeof res === 'object' && 'error' in res) setFailed(true);
    } catch {
      setFailed(true);
    }
  };

  const options = SPOKEN_LANGUAGE_CODES.filter((c) => !selected.includes(c))
    .map((c) => ({ value: c, label: name(c) }))
    .sort((a, b) => a.label.localeCompare(b.label));

  return (
    <GlassCard>
      <div className="mb-4 text-xs font-semibold uppercase tracking-[0.16em] text-foreground/55">
        {t('settings.speaksLanguages.title')}
      </div>
      <p className="mb-4 text-sm text-foreground/55">{t('settings.speaksLanguages.description')}</p>

      {selected.length > 0 ? (
        <ul className="mb-4 flex flex-wrap gap-2">
          {selected.map((code) => (
            <li
              key={code}
              className="flex items-center gap-2 rounded-full bg-foreground/[0.06] px-3 py-1.5 text-sm"
            >
              <Languages size={14} aria-hidden="true" className="text-foreground/40" />
              <span className="text-foreground">{name(code)}</span>
              <Button
                variant="unstyled"
                onClick={() => void save(selected.filter((c) => c !== code))}
                disabled={busy}
                aria-label={t('settings.speaksLanguages.remove', { name: name(code) })}
                className="ml-1 rounded-full p-0.5 transition-colors hover:bg-foreground/10"
              >
                <X size={12} aria-hidden="true" className="text-foreground/40" />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mb-4 text-sm text-foreground/40">{t('settings.speaksLanguages.empty')}</p>
      )}

      <Dropdown
        options={options}
        value=""
        onChange={(code) => code && void save([...selected, code])}
        placeholder={t('settings.speaksLanguages.add')}
        aria-label={t('settings.speaksLanguages.addLabel')}
        disabled={!jobPrefs || busy || options.length === 0}
        searchable
      />
      {failed && (
        <p role="alert" className="mt-3 text-sm text-red-400">
          {t('settings.speaksLanguages.saveError')}
        </p>
      )}
    </GlassCard>
  );
}
