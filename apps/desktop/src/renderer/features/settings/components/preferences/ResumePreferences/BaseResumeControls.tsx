import { Pencil } from 'lucide-react';
import { useId, useRef, useState } from 'react';

import { useTranslation } from '@ajh/translations';
import { Button, Input } from '@ajh/ui';

const MAX_TITLE = 512;

interface TitleProps {
  title: string;
  /** Resolves when saved; rejects on failure (the caller already notified). */
  onSave: (title: string) => Promise<void>;
}

/** Résumé title with an inline rename: Enter/blur saves, Escape cancels. */
export function ResumeTitleEditor({ title, onSave }: TitleProps) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(title);
  const [error, setError] = useState(false);
  const done = useRef(false);
  const errorId = useId();

  const start = () => {
    done.current = false;
    setDraft(title);
    setError(false);
    setEditing(true);
  };

  const commit = async () => {
    if (done.current) return;
    const next = draft.trim();
    if (!next) {
      setError(true);
      return;
    }
    done.current = true;
    if (next === title) {
      setEditing(false);
      return;
    }
    try {
      await onSave(next);
      setEditing(false);
    } catch {
      done.current = false;
    }
  };

  const cancel = () => {
    done.current = true;
    setEditing(false);
  };

  if (!editing) {
    return (
      <span className="flex min-w-0 items-center gap-1">
        <span className="truncate text-sm font-medium">{title}</span>
        <Button
          variant="ghost"
          onClick={start}
          title={t('settings.resume.rename')}
          aria-label={t('settings.resume.rename')}
          className="h-6 w-6 shrink-0 p-0 text-foreground/30 hover:text-foreground/70"
        >
          <Pencil size={11} />
        </Button>
      </span>
    );
  }

  return (
    <span className="flex min-w-0 flex-col gap-1">
      <Input
        autoFocus
        value={draft}
        maxLength={MAX_TITLE}
        aria-label={t('settings.resume.rename')}
        aria-invalid={error}
        aria-describedby={error ? errorId : undefined}
        onChange={(e) => {
          setDraft(e.target.value);
          setError(false);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            void commit();
          } else if (e.key === 'Escape') {
            e.stopPropagation();
            cancel();
          }
        }}
        onBlur={() => void commit()}
      />
      {error && (
        <span id={errorId} role="alert" className="text-xs text-red-400">
          {t('settings.resume.titleRequired')}
        </span>
      )}
    </span>
  );
}

/** The "Base" marker shown next to a base résumé's title. */
export function BaseBadge() {
  const { t } = useTranslation();
  return (
    <span className="shrink-0 rounded-full bg-foreground/10 px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-foreground/70">
      {t('settings.resume.baseBadge')}
    </span>
  );
}
