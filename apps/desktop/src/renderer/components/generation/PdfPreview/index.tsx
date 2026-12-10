import { FileWarning, Loader2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { useTranslation } from '@ajh/translations';
import { Button, cn, Image } from '@ajh/ui';

import { DocumentViewer, type ViewerItem } from '@/components/generation/DocumentViewer';
import {
  type GenerationMeta,
  type LetterLayoutId,
  renderDocumentPreview,
  type TemplateId,
} from '@/lib/generate';
import { useDocumentBodyPt, useDocumentFontFamily } from '@/store/preferences-store';

import { useSiblingPages } from './useSiblingPages';

interface PdfPreviewProps {
  /** Canonical document text (the same raw string copy/export read). */
  text: string;
  docType: 'resume' | 'cover-letter';
  meta?: GenerationMeta | null;
  templateId: TemplateId;
  atsMode?: boolean;
  /** Per-export document accent (6-hex) — mirrors the real export so preview is faithful. */
  accent?: string;
  /** Cover-letter layout — mirrors the real export so the cover preview is faithful. */
  letterLayoutId?: LetterLayoutId;
  /** Export market/locale (resolved by the caller, mirroring the real export). */
  locale?: string;
  /**
   * Text of the OTHER document (résumé ↔ cover letter) of the same run. When set
   * and non-empty, the full-size viewer can page between the two.
   */
  siblingText?: string;
  /** Locale for the sibling document — resolved separately (a letter's market ≠ the résumé locale). */
  siblingLocale?: string;
  /** Skip rendering — e.g. while the document is still generating. */
  paused?: boolean;
  /** Rendered page count, emitted after each successful render. */
  onPageCount?: (pages: number) => void;
  className?: string;
}

/**
 * Settle delay before re-rendering the preview. The incoming `text` now changes
 * only on discrete events (initial generation, regeneration, explicit Save,
 * doc/template/locale switch) — never per keystroke — so no throttling is needed;
 * a fresh commit recompiles immediately.
 */
const DEBOUNCE_MS = 0;

type Status = 'idle' | 'rendering' | 'ready' | 'error';

/**
 * Live preview that renders the **real exported document** (not an approximation):
 * it calls the same Rust Typst renderer the export uses (`renderDocumentPreview`),
 * and shows the returned SVG pages as stacked `<img>` elements (one per page) in a
 * scrollable container. The `text` it receives is the COMMITTED document text,
 * which the caller refreshes only on discrete events (initial generation,
 * regeneration, explicit Save, doc/template/locale switch) — not on every
 * keystroke — so each change triggers a single recompile. The last good pages stay
 * on screen during a re-render (corner spinner overlay) and after a transient failure.
 *
 * This is the authoritative output before download — see ADR-012.
 * SVGs are rendered via Blob object URLs (`URL.createObjectURL`) — revoked on each
 * new render batch and on unmount; CSP `img-src 'self' blob:` allows this.
 */
export function PdfPreview({
  text,
  docType,
  meta,
  templateId,
  atsMode = false,
  accent,
  letterLayoutId,
  locale,
  siblingText,
  siblingLocale,
  paused = false,
  onPageCount,
  className,
}: PdfPreviewProps) {
  const { t } = useTranslation();
  const fontFamily = useDocumentFontFamily();
  const bodyPt = useDocumentBodyPt();
  const [pageUrls, setPageUrls] = useState<string[]>([]);
  const [status, setStatus] = useState<Status>('idle');
  const [viewerOpen, setViewerOpen] = useState(false);
  // null = follow this document's own slot; set once the user pages.
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const openViewer = () => {
    setViewerIndex(null);
    setViewerOpen(true);
  };
  const closeViewer = () => setViewerOpen(false);
  // Monotonic token so a slow render that resolves after a newer edit is ignored.
  const renderToken = useRef(0);
  // Track current object URLs so we can revoke them when replaced or on unmount.
  const urlsRef = useRef<string[]>([]);
  // Track last rendered docType to detect doc-switch vs. same-doc edit.
  const prevDocTypeRef = useRef<string | null>(null);
  // Latest-ref for the page-count callback so an inline arrow from the parent
  // does not become a render dependency and re-trigger the render effect.
  const onPageCountRef = useRef(onPageCount);
  useEffect(() => {
    onPageCountRef.current = onPageCount;
  });

  // Revoke all object URLs on unmount.
  useEffect(() => {
    return () => {
      urlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  useEffect(() => {
    if (paused || !text.trim()) {
      // Invalidate any render already in flight BEFORE returning. Without this
      // bump, a render started for the previous text resolves after we've gone
      // idle, still sees `token === renderToken.current`, and publishes pages
      // (and a page count) for a document that is no longer on screen.
      ++renderToken.current;
      setStatus('idle');
      return;
    }

    // Detect a doc switch (résumé ↔ cover letter). On first render prevDocTypeRef
    // is null — treat that as a non-switch so we don't clear before the initial load.
    const isDocSwitch = prevDocTypeRef.current !== null && prevDocTypeRef.current !== docType;
    prevDocTypeRef.current = docType;

    if (isDocSwitch) {
      // Clear stale pages immediately so the centered loader shows instead of the
      // previous doc's image. Revoke old blob URLs to avoid leaking memory.
      urlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      urlsRef.current = [];
      setPageUrls([]);
      onPageCountRef.current?.(0);
    }

    const token = ++renderToken.current;
    setStatus('rendering');
    // Doc switch: render immediately (nothing to debounce). Same-doc edit: debounce.
    const delay = isDocSwitch ? 0 : DEBOUNCE_MS;
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const result = await renderDocumentPreview(
            text,
            docType,
            meta ?? undefined,
            templateId,
            atsMode,
            locale,
            accent,
            letterLayoutId
          );
          if (token !== renderToken.current) return; // superseded by a newer edit
          // Revoke old batch before creating new URLs.
          urlsRef.current.forEach((url) => URL.revokeObjectURL(url));
          const newUrls = result.map((svg) =>
            URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
          );
          urlsRef.current = newUrls;
          setPageUrls(newUrls);
          setStatus('ready');
          onPageCountRef.current?.(newUrls.length);
        } catch {
          if (token !== renderToken.current) return;
          setStatus('error');
        }
      })();
    }, delay);
    return () => clearTimeout(timer);
    // fontFamily/bodyPt are read from the store inside renderDocumentPreview; they
    // are deps only so a change re-renders the preview.
  }, [
    text,
    docType,
    meta,
    templateId,
    atsMode,
    accent,
    letterLayoutId,
    locale,
    paused,
    fontFamily,
    bodyPt,
  ]);

  const hasPages = pageUrls.length > 0;
  // The viewer must not outlive the pages it shows (it would reappear later).
  if (!hasPages && viewerOpen) setViewerOpen(false);
  const siblingPages = useSiblingPages(
    viewerOpen && siblingText?.trim()
      ? {
          text: siblingText,
          docType: docType === 'resume' ? 'cover-letter' : 'resume',
          meta,
          templateId,
          atsMode,
          accent,
          letterLayoutId,
          locale: siblingLocale,
          fontFamily,
          bodyPt,
        }
      : null
  );
  const nameOf = (d: 'resume' | 'cover-letter') =>
    t(d === 'resume' ? 'autopilot.apply.target.resume' : 'autopilot.apply.target.cover');
  const mine: ViewerItem = { id: docType, title: nameOf(docType), pages: pageUrls };
  const other: ViewerItem | null = siblingText?.trim()
    ? {
        id: 'sibling',
        title: nameOf(docType === 'resume' ? 'cover-letter' : 'resume'),
        pages: siblingPages,
      }
    : null;
  const viewerItems = other ? (docType === 'resume' ? [mine, other] : [other, mine]) : [mine];
  const mineIndex = viewerItems.indexOf(mine);
  const title = t('aiGenerate.pdfPreview.title');

  return (
    <div
      className={cn(
        'relative h-full w-full overflow-hidden rounded-lg border border-[var(--border-clear)] bg-card',
        className
      )}
    >
      {hasPages ? (
        <div className="h-full w-full overflow-y-auto">
          <Button
            variant="unstyled"
            aria-label={t('documentViewer.open')}
            onClick={openViewer}
            className="block w-full cursor-zoom-in"
          >
            <div className="flex flex-col items-center gap-4 p-4">
              {pageUrls.map((url, i) => (
                <div key={`${i}-${url}`} className="w-full rounded bg-white shadow-sm">
                  <Image
                    src={url}
                    alt={t('documentViewer.pageAlt', {
                      title,
                      page: i + 1,
                      pages: pageUrls.length,
                    })}
                    preview={false}
                    rootClassName="w-full"
                    className="w-full"
                  />
                </div>
              ))}
            </div>
          </Button>
        </div>
      ) : status === 'error' ? (
        <div className="flex h-full flex-col items-center justify-center gap-2 text-foreground/40">
          <FileWarning size={20} />
          <p className="text-[12px]">{t('aiGenerate.pdfPreview.failed')}</p>
        </div>
      ) : status === 'rendering' ? (
        <div className="flex h-full flex-col items-center justify-center gap-2 text-foreground/40">
          <Loader2 size={18} className="animate-spin text-brand-soft" />
          <p className="text-[12px]">{t('aiGenerate.pdfPreview.rendering')}</p>
        </div>
      ) : (
        <div className="flex h-full items-center justify-center text-[12px] text-foreground/25">
          {t('aiGenerate.pdfPreview.empty')}
        </div>
      )}

      {hasPages && (
        <>
          <DocumentViewer
            open={viewerOpen}
            onClose={closeViewer}
            items={viewerItems}
            index={viewerIndex ?? mineIndex}
            onIndexChange={setViewerIndex}
          />
        </>
      )}

      {/* Keep last good pages visible during re-render / after transient failure,
          with a corner indicator instead of blanking the pane. */}
      {hasPages && status === 'rendering' && (
        <div className="absolute right-2 top-2 flex items-center gap-1.5 rounded-lg bg-black/55 px-2 py-1 text-[10px] text-white/85 backdrop-blur-sm">
          <Loader2 size={10} className="animate-spin" />
          {t('aiGenerate.pdfPreview.rendering')}
        </div>
      )}
      {hasPages && status === 'error' && (
        <div className="absolute right-2 top-2 flex items-center gap-1.5 rounded-lg bg-red-500/70 px-2 py-1 text-[10px] text-white/90 backdrop-blur-sm">
          <FileWarning size={10} />
          {t('aiGenerate.pdfPreview.failed')}
        </div>
      )}
    </div>
  );
}
