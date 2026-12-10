import { useQuery } from '@tanstack/react-query';

import {
  type GenerationMeta,
  type LetterLayoutId,
  renderDocumentPreview,
  type TemplateId,
} from '@/lib/generate';

import { keys } from '../query-client';

export interface DocumentPreviewParams {
  text: string;
  docType: 'resume' | 'cover-letter';
  meta?: GenerationMeta | null;
  templateId: TemplateId;
  atsMode: boolean;
  accent?: string;
  letterLayoutId?: LetterLayoutId;
  locale?: string;
  /**
   * Document font/size are read from the preferences store inside the render; they
   * are part of the key only so a change re-renders instead of serving a stale cache.
   */
  fontFamily?: string;
  bodyPt?: number;
}

/**
 * The real exported document rendered as SVG pages (the same Typst path as the
 * export). Disabled for a `null`/blank request. Results are kept only while
 * observed (`gcTime: 0`) — they are bulky and a re-open should re-render — and a
 * request superseded by a new key never reaches the observer.
 */
export const useDocumentPreviewSvgs = (params: DocumentPreviewParams | null) =>
  useQuery<string[]>({
    queryKey: keys.export.preview(params),
    queryFn: () => {
      const p = params as DocumentPreviewParams;
      return renderDocumentPreview(
        p.text,
        p.docType,
        p.meta ?? undefined,
        p.templateId,
        p.atsMode,
        p.locale,
        p.accent,
        p.letterLayoutId
      );
    },
    enabled: Boolean(params?.text.trim()),
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
  });
