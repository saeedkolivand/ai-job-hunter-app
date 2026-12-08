import type { GenerationMeta } from '@ajh/prompts/generate';
import { toLanguageCode } from '@ajh/shared/language-detection';

import { VALID_LOCALES } from './locales';

/** The `outputLanguage` preference value meaning "write in the job ad's language". */
export const OUTPUT_LANGUAGE_AUTO = 'auto';

/** The user's explicit output-language code, or `undefined` for 'auto'/unknown values. */
export function explicitOutputLanguage(outputLanguage: string | undefined): string | undefined {
  return outputLanguage && VALID_LOCALES.includes(outputLanguage) ? outputLanguage : undefined;
}

/**
 * Apply the user's output-language choice to freshly extracted metadata: an explicit
 * language replaces `targetLanguage` and `mismatch` is recomputed against the source
 * résumé. 'auto' restores the automatic target (the job ad's language, else the one the
 * model extracted — remembered in `autoTargetLanguage`), so switching back after an
 * earlier override never leaves a stale target on the meta, even for an unknown ad.
 */
export function applyOutputLanguage(meta: GenerationMeta, outputLanguage: string): GenerationMeta {
  const auto = meta.autoTargetLanguage ?? meta.targetLanguage;
  const adLanguage = toLanguageCode(meta.jobAdLanguage);
  const explicit = explicitOutputLanguage(outputLanguage);
  const target = explicit ?? (/^[a-z]{2}$/.test(adLanguage) ? adLanguage : auto);
  if (!/^[a-z]{2}$/.test(target) || target === meta.targetLanguage) return meta;
  return {
    ...meta,
    targetLanguage: target,
    autoTargetLanguage: auto,
    mismatch: toLanguageCode(meta.resumeLanguage) !== target,
  };
}
