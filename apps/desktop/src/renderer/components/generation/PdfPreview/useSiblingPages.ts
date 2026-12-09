import { useEffect, useState } from 'react';

import {
  type GenerationMeta,
  type LetterLayoutId,
  renderDocumentPreview,
  type TemplateId,
} from '@/lib/generate';

interface SiblingRender {
  text?: string;
  docType: 'resume' | 'cover-letter';
  meta?: GenerationMeta | null;
  templateId: TemplateId;
  atsMode: boolean;
  accent?: string;
  letterLayoutId?: LetterLayoutId;
  locale?: string;
  /** Render only while the viewer is open — the other document is never previewed inline. */
  enabled: boolean;
}

/**
 * Renders the OTHER document (résumé ↔ cover letter) for the full-size viewer so
 * the two can be compared there. Blob URLs are revoked on change/unmount.
 */
export function useSiblingPages({
  text,
  docType,
  meta,
  templateId,
  atsMode,
  accent,
  letterLayoutId,
  locale,
  enabled,
}: SiblingRender): string[] {
  const [urls, setUrls] = useState<string[]>([]);
  useEffect(() => {
    if (!enabled || !text?.trim()) return;
    let cancelled = false;
    let made: string[] = [];
    renderDocumentPreview(
      text,
      docType,
      meta ?? undefined,
      templateId,
      atsMode,
      locale,
      accent,
      letterLayoutId
    )
      .then((svgs) => {
        if (cancelled) return;
        made = svgs.map((svg) => URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })));
        setUrls(made);
      })
      .catch(() => {
        if (!cancelled) setUrls([]);
      });
    return () => {
      cancelled = true;
      made.forEach((u) => URL.revokeObjectURL(u));
      setUrls([]);
    };
  }, [enabled, text, docType, meta, templateId, atsMode, accent, letterLayoutId, locale]);
  return urls;
}
