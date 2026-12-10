import { ChevronDown, Languages } from 'lucide-react';
import { motion } from 'motion/react';
import {
  type HTMLAttributes,
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from 'react';

import { useTranslation } from '@ajh/translations';
import { Button, resolveTransition, transition } from '@ajh/ui';

import { useLanguageNames } from '@/hooks/use-language-names';

interface Props {
  title: string;
  company: string;
  /** Codes of required languages the user doesn't speak. Empty/absent = not flagged. */
  requiresLanguages?: string[];
  /** The full row, shown once the user expands the folded one. */
  children: ReactNode;
  /** Spread on the folded row's root (e.g. listbox option semantics). */
  rowProps?: HTMLAttributes<HTMLDivElement> & Record<`data-${string}`, string>;
  /** Element to hand focus to after an expand, instead of the revealed row. */
  focusAfterExpand?: RefObject<HTMLElement | null>;
}

/**
 * Folds a job whose posting requires a language the user doesn't speak (#1682):
 * a compact title / company / "Requires German" row with an expand action. An
 * unflagged job renders its children untouched.
 */
export function RequiredLanguageFold({
  title,
  company,
  requiresLanguages,
  children,
  rowProps,
  focusAfterExpand,
}: Props) {
  const { t } = useTranslation();
  const { list } = useLanguageNames();
  const [expanded, setExpanded] = useState(false);
  const revealedRef = useRef<HTMLDivElement>(null);
  const flagged = (requiresLanguages?.length ?? 0) > 0;

  useEffect(() => {
    if (!expanded) return;
    (focusAfterExpand?.current ?? revealedRef.current)?.focus();
  }, [expanded, focusAfterExpand]);

  if (!flagged) return <>{children}</>;

  if (expanded) {
    return (
      <motion.div
        ref={revealedRef}
        tabIndex={-1}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={resolveTransition(transition.fast)}
        className="outline-none"
      >
        {children}
      </motion.div>
    );
  }

  const reason = t('jobs.languageFold.requires', {
    count: requiresLanguages?.length ?? 0,
    languages: list(requiresLanguages ?? []),
  });

  return (
    <div
      {...rowProps}
      className="flex items-center gap-3 border-b border-[var(--border-clear)] px-3 py-2 text-foreground/60"
    >
      <Languages size={14} aria-hidden="true" className="shrink-0 text-foreground/40" />
      <div className="min-w-0 flex-1">
        <div className="truncate text-[12px] font-medium">{title}</div>
        <div className="flex min-w-0 items-center gap-1.5 text-[11px] text-foreground/50">
          <span className="truncate">{company}</span>
          <span className="shrink-0">· {reason}</span>
        </div>
      </div>
      <Button
        variant="ghost"
        size="sm"
        aria-expanded={false}
        aria-label={t('jobs.languageFold.expand', { title, reason })}
        // The listbox ancestor preventDefaults Enter/Space, which would cancel this button's
        // native activation; keep the key event from reaching it (no preventDefault here).
        onKeyDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          setExpanded(true);
        }}
      >
        <ChevronDown size={12} aria-hidden="true" /> {t('jobs.languageFold.show')}
      </Button>
    </div>
  );
}
