import type { ExportFontFamily } from '@ajh/shared';

import { DOCUMENT_BODY_PT_MAX, DOCUMENT_BODY_PT_MIN } from '@/store/preferences-schema';
import { usePreferencesStore } from '@/store/preferences-store';

/** Body-size presets. `default` = the template's own size, so it sends nothing. */
export const BODY_PT_PRESETS = { small: 9.5, default: undefined, large: 11.5 } as const;
export type BodyPtPreset = keyof typeof BODY_PT_PRESETS;

export const clampBodyPt = (pt: number): number =>
  Math.min(DOCUMENT_BODY_PT_MAX, Math.max(DOCUMENT_BODY_PT_MIN, pt));

/** Which preset a stored body size selects; a typed custom number selects none. */
export function bodyPresetOf(pt: number | undefined): BodyPtPreset | undefined {
  if (pt === undefined) return 'default';
  return (['small', 'large'] as const).find((k) => BODY_PT_PRESETS[k] === pt);
}

/**
 * The remembered font/size as request fields. Keys are ABSENT (not `undefined`)
 * for "Template default", so the wire request carries neither. Shared by the
 * export and the preview so the two always agree.
 */
export function getDocumentOverrides(): { fontFamily?: ExportFontFamily; bodyPt?: number } {
  const { documentFontFamily, documentBodyPt } = usePreferencesStore.getState();
  return {
    ...(documentFontFamily ? { fontFamily: documentFontFamily } : {}),
    ...(documentBodyPt !== undefined ? { bodyPt: clampBodyPt(documentBodyPt) } : {}),
  };
}
