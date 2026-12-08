import { Scissors } from 'lucide-react';

import { useTranslation } from '@ajh/translations';
import { Button } from '@ajh/ui';

import { useTrimSuggestions } from '@/services/use-match';
import { DOCUMENT_BODY_PT_SHRINK_FLOOR } from '@/store/preferences-schema';
import { usePreferencesStore } from '@/store/preferences-store';

interface TrimPanelProps {
  /** Committed résumé text — the same string the preview rendered. */
  resumeText: string;
  /** Raw job ad. Empty disables the panel: there is nothing to rank against. */
  jobText: string;
  /** Rendered page count, from the preview. */
  pages: number;
  /** Export market — resolves the market's customary length. */
  locale?: string;
  /** Active template's own body size (pt) — where a first shrink starts when none is remembered. */
  templateBodyPt?: number;
}

/** How many suggestions to show before the list stops being advice and starts being a chore. */
const VISIBLE = 6;

/**
 * Shortest document that could possibly overflow any market's target. No
 * `LocaleProfile` sets `max_pages` below 2, so a 1–2 page résumé can never be
 * over — pinned by `no_market_targets_fewer_than_two_pages` in
 * `commands/match_resume.rs`. Used only to skip the query; the real comparison
 * is against the market's own `maxPages` below.
 */
const SHORTEST_OVERFLOW = 2;

/** Fallback starting point of a shrink when the caller can't say the template's size. */
const DEFAULT_BODY_PT = 10;
const SHRINK_STEP_PT = 0.5;

/**
 * Advisory "this is running long" panel: when the rendered résumé exceeds the
 * export market's customary page count, rank its bullets by how little of THIS
 * posting's vocabulary each one carries and show the weakest first.
 *
 * Read-only by design — it never edits the document. Removing a line the user
 * spent a career earning is their call, made in the editor beside this panel.
 *
 * `ponytail:` native `<details>` rather than a state-driven disclosure — the
 * platform already ships open/close, keyboard support, and the a11y semantics.
 */
export function TrimPanel({ resumeText, jobText, pages, locale, templateBodyPt }: TrimPanelProps) {
  const { t } = useTranslation();
  // A document short enough that no market could call it long never runs the
  // query at all — the common case costs nothing.
  const pageTarget = usePreferencesStore((s) => s.pageTarget);
  const bodyPt = usePreferencesStore((s) => s.documentBodyPt);
  const setBodyPt = usePreferencesStore((s) => s.setDocumentBodyPt);
  // The user's own target beats the market's; a 1-page target can be overrun by
  // a 2-page résumé, so it lowers the cheap pre-check too.
  const { data } = useTrimSuggestions(
    resumeText,
    jobText,
    locale,
    pages > (pageTarget ?? SHORTEST_OVERFLOW)
  );

  if (!data) return null;
  const maxPages = pageTarget ?? data.maxPages;
  if (pages <= maxPages) return null;

  const currentPt = bodyPt ?? templateBodyPt ?? DEFAULT_BODY_PT;
  const atFloor = currentPt <= DOCUMENT_BODY_PT_SHRINK_FLOOR;

  const lines = data.lines.slice(0, VISIBLE);

  return (
    <details className="shrink-0 border-t border-amber-400/20 bg-amber-400/5 px-6 py-2">
      <summary className="flex cursor-pointer list-none items-center gap-2 text-[11px] text-amber-400/80">
        <Scissors size={11} className="shrink-0" />
        {lines.length > 0
          ? t('aiGenerate.trim.summary', { count: lines.length, pages, maxPages })
          : t('aiGenerate.trim.noKeywords')}
      </summary>

      {/* Lowers the remembered body size one step; the preview re-renders from
          the same preference. Nothing is cut automatically. */}
      <Button
        size="sm"
        variant="default"
        className="mt-2"
        disabled={atFloor}
        onClick={() =>
          setBodyPt(Math.max(DOCUMENT_BODY_PT_SHRINK_FLOOR, currentPt - SHRINK_STEP_PT))
        }
      >
        {t('aiGenerate.trim.shrink')}
      </Button>

      {lines.length > 0 && (
        <>
          <p className="mt-2 text-[10px] text-foreground/35">{t('aiGenerate.trim.hint')}</p>
          <ul className="mt-1.5 flex flex-col gap-1.5 pb-1">
            {lines.map((line) => (
              <li
                key={line.text}
                className="flex items-baseline gap-2 text-[11px] text-foreground/60"
              >
                <span className="min-w-0 flex-1 truncate">{line.text}</span>
                {line.hits.length > 0 && (
                  <span className="shrink-0 text-[10px] text-foreground/30">
                    {line.hits.join(' · ')}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </details>
  );
}
