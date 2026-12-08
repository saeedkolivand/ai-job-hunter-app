import { type KeyboardEvent, useState } from 'react';

import { cn } from '../../lib/cn';
import { Input } from '../Input';
import { Tag } from '../Tag';

export interface TagInputProps {
  /** Committed chips (controlled). */
  value: string[];
  onChange: (value: string[]) => void;
  /** Most chips allowed; at the cap the text field is disabled. Unlimited when omitted. */
  max?: number;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  /** Forwarded to the text field so an external `<label htmlFor>` resolves. */
  id?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean;
  /** Accessible name for a chip's remove button. Pass a localized string. Default `Remove <tag>`. */
  removeLabel?: (tag: string) => string;
  /** Also commit the typed text when the field loses focus. */
  commitOnBlur?: boolean;
  /** Reports the uncommitted text on every change, so a form can submit it with the chips. */
  onDraftChange?: (draft: string) => void;
  /** Called for keys the field did not consume (e.g. Enter on an empty draft). */
  onKeyDown?: (e: KeyboardEvent<HTMLInputElement>) => void;
}

/**
 * Free-text chip field. Enter or comma commits the typed text as a chip,
 * Backspace on an empty field removes the last one, and each chip has its own
 * remove button. Duplicates (case-insensitive) and blanks are ignored.
 */
export function TagInput({
  value,
  onChange,
  max,
  placeholder,
  disabled,
  className,
  id,
  removeLabel = (tag) => `Remove ${tag}`,
  commitOnBlur,
  onDraftChange,
  onKeyDown,
  ...aria
}: TagInputProps) {
  const [draft, setDraftState] = useState('');
  const full = max !== undefined && value.length >= max;

  const setDraft = (next: string) => {
    setDraftState(next);
    onDraftChange?.(next);
  };

  const commit = () => {
    const text = draft.trim();
    if (!text) return false;
    const dup = value.some((v) => v.toLowerCase() === text.toLowerCase());
    if (!dup && !full) onChange([...value, text]);
    setDraft('');
    return true;
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    // An IME confirmation keystroke (Enter/comma) belongs to the IME: neither commit
    // a chip nor let a consumer (e.g. "Enter starts the search") act on it.
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'Enter' || e.key === ',') {
      if (e.key === ',' || draft.trim()) {
        e.preventDefault();
        commit();
        return;
      }
    } else if (e.key === 'Backspace' && draft === '' && value.length > 0) {
      onChange(value.slice(0, -1));
      return;
    }
    onKeyDown?.(e);
  };

  return (
    <div
      className={cn(
        'bg-field flex min-h-9 w-full flex-wrap items-center gap-1.5 rounded-lg border border-[var(--border-clear)] px-2 py-1 transition-colors',
        'focus-within:border-brand/35 focus-within:ring-2 focus-within:ring-brand/30',
        disabled && 'opacity-50',
        className
      )}
    >
      {value.map((tag) => (
        <Tag
          key={tag}
          closable
          closeLabel={removeLabel(tag)}
          onClose={(e) => {
            // Controlled: the parent drops the chip; Tag must not hide itself.
            e.preventDefault();
            if (!disabled) onChange(value.filter((v) => v !== tag));
          }}
        >
          {tag}
        </Tag>
      ))}
      <Input
        id={id}
        variant="unstyled"
        value={draft}
        disabled={disabled || full}
        placeholder={full ? undefined : placeholder}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={commitOnBlur ? commit : undefined}
        className="min-w-24 flex-1 bg-transparent text-sm text-foreground placeholder:text-foreground/25 outline-none"
        {...aria}
      />
    </div>
  );
}
