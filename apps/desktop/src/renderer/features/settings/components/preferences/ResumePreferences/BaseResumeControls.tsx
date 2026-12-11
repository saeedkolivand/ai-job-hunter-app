import { Pencil } from 'lucide-react';
import { useId, useRef, useState } from 'react';

import { useTranslation } from '@ajh/translations';
import { Button, Input } from '@ajh/ui';

import { useMachine } from '@/hooks/use-machine';
import { titleEditMachine } from '@/lib/machines/title-edit.machine';

const MAX_TITLE = 512;

interface TitleProps {
  title: string;
  /** Resolves when saved; rejects on failure (the caller already notified). */
  onSave: (title: string) => Promise<void>;
}

/** Résumé title with an inline rename: Enter/blur saves, Escape cancels. */
export function ResumeTitleEditor({ title, onSave }: TitleProps) {
  const { t } = useTranslation();
  const [state, send] = useMachine(titleEditMachine, 'view');
  const [draft, setDraft] = useState(title);
  const [error, setError] = useState(false);
  // Set by the Escape / saved exit paths only (never blur: Tab keeps its natural order).
  const refocus = useRef(false);
  const inFlight = useRef(false);
  // Cleared by any blur after Enter, so a Tab-away during the save keeps its focus.
  const keepFocus = useRef(false);
  const errorId = useId();

  const renameRef = (node: HTMLButtonElement | null) => {
    if (node && refocus.current) {
      refocus.current = false;
      node.focus();
    }
  };

  const start = () => {
    setDraft(title);
    setError(false);
    send('EDIT');
  };

  const commit = async (viaKeyboard: boolean) => {
    if (inFlight.current || state !== 'editing') return;
    const next = draft.trim();
    if (!next) {
      setError(true);
      return;
    }
    if (next === title) {
      refocus.current = viaKeyboard;
      send('DONE');
      return;
    }
    inFlight.current = true;
    keepFocus.current = viaKeyboard;
    send('SAVE');
    try {
      await onSave(next);
      refocus.current = keepFocus.current;
      send('DONE');
    } catch {
      send('FAIL');
    } finally {
      inFlight.current = false;
    }
  };

  const cancel = () => {
    if (inFlight.current) return;
    refocus.current = true;
    send('CANCEL');
  };

  if (state === 'view') {
    return (
      <span className="flex min-w-0 items-center gap-1">
        <span className="truncate text-sm font-medium">{title}</span>
        <Button
          ref={renameRef}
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
        readOnly={state === 'saving'}
        aria-busy={state === 'saving'}
        aria-label={t('settings.resume.rename')}
        aria-invalid={error}
        aria-describedby={error ? errorId : undefined}
        onChange={(e) => {
          setDraft(e.target.value);
          setError(false);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            if (e.nativeEvent.isComposing || e.keyCode === 229) return;
            e.preventDefault();
            void commit(true);
          } else if (e.key === 'Escape') {
            e.stopPropagation();
            cancel();
          }
        }}
        onBlur={() => {
          keepFocus.current = false;
          void commit(false);
        }}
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
