import { useTranslation } from '@ajh/translations';

/**
 * Language names in the UI locale. Names come from `Intl.DisplayNames` and joins
 * from `Intl.ListFormat` — no name table to maintain or translate. An unknown
 * code falls back to its upper-cased form rather than throwing.
 */
export function useLanguageNames() {
  const { i18n } = useTranslation();
  const locale = i18n?.resolvedLanguage ?? i18n?.language ?? 'en';

  const name = (code: string): string => {
    try {
      return new Intl.DisplayNames([locale], { type: 'language' }).of(code) ?? code.toUpperCase();
    } catch {
      return code.toUpperCase();
    }
  };

  const list = (codes: string[]): string =>
    new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(codes.map(name));

  return { name, list, locale };
}
