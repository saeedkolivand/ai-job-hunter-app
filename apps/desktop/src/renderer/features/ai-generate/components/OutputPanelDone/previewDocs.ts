import { type GenerationMeta, resolveMarket } from '@/lib/generate';

type Out = 'resume' | 'cover';

/**
 * The active document type, the locales of the active preview and of the viewer's
 * other document, and that document's text. The cover letter follows the resolved market (job country → language →
 * override), exactly like the real export; the résumé keeps `locale`. The sibling's text
 * is held back while IT is still generating, so streamed updates don't re-render (and
 * blank) it inside the open viewer — the same gate as `paused`.
 */
export function previewDocs(o: {
  activeOut: Out;
  generatingDoc: Out | null;
  resumeOut: string;
  coverOut: string;
  locale?: string;
  meta: GenerationMeta | null;
}) {
  const coverLocale = resolveMarket({
    jobCountry: o.meta?.jobCountry,
    targetLanguage: o.meta?.targetLanguage,
    override: o.locale,
  });
  const coverActive = o.activeOut === 'cover';
  const sibling: Out = coverActive ? 'resume' : 'cover';
  return {
    docType: coverActive ? ('cover-letter' as const) : ('resume' as const),
    previewLocale: coverActive ? coverLocale : o.locale,
    siblingLocale: coverActive ? o.locale : coverLocale,
    siblingText: o.generatingDoc === sibling ? undefined : coverActive ? o.resumeOut : o.coverOut,
  };
}
