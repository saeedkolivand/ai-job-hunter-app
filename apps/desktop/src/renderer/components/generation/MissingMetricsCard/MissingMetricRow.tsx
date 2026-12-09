import { Check } from 'lucide-react';
import { useId, useRef, useState } from 'react';

import type { MissingMetric } from '@ajh/shared/ipc';
import {
  ACHIEVEMENT_FACT_MAX_COMPANY,
  ACHIEVEMENT_FACT_MAX_TEXT,
  ACHIEVEMENT_FACT_MAX_TITLE,
  ACHIEVEMENT_FACT_MIN_COMPANY,
} from '@ajh/shared/schemas';
import { useTranslation } from '@ajh/translations';
import { Button, Input } from '@ajh/ui';

import { useSaveAchievementFact } from '@/services/use-achievement-facts';

/** One bullet with no number: role (editable, prefilled) + the number that shows the result. */
export function MissingMetricRow({ item, onSaved }: { item: MissingMetric; onSaved: () => void }) {
  const { t } = useTranslation();
  const uid = useId();
  const save = useSaveAchievementFact();
  const [company, setCompany] = useState(item.company ?? '');
  const [title, setTitle] = useState(item.title ?? '');
  const [text, setText] = useState('');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<'required' | 'companyInvalid' | 'saveFailed' | null>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const companyBad = error === 'companyInvalid';
  const textBad = error === 'required' || error === 'saveFailed';

  // Editing a field drops the error it caused (a failed save clears on any edit).
  const edited = (...kinds: Array<typeof error>) => setError((e) => (kinds.includes(e) ? null : e));

  const submit = async () => {
    if (save.isPending) return;
    if (company.trim().length < ACHIEVEMENT_FACT_MIN_COMPANY) {
      setError('companyInvalid');
      return;
    }
    if (!text.trim()) {
      setError('required');
      return;
    }
    setError(null);
    try {
      await save.mutateAsync({ company, title, text });
      setSaved(true);
      onSaved();
      // The form unmounts; hand focus to the always-present status line.
      requestAnimationFrame(() => statusRef.current?.focus());
    } catch {
      setError('saveFailed');
    }
  };

  return (
    <li className="space-y-2 rounded-lg border border-[var(--border-clear)] bg-muted/30 p-3">
      <p className="text-xs leading-relaxed text-foreground/80">{item.bullet}</p>
      <p
        ref={statusRef}
        tabIndex={-1}
        role="status"
        className="flex items-center gap-1.5 text-[11px] text-foreground/60 outline-none empty:hidden"
      >
        {saved && (
          <>
            <Check size={12} className="text-brand" aria-hidden="true" />
            {t('aiGenerate.missingMetrics.saved')}
          </>
        )}
      </p>
      {!saved && (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <div className="grid gap-2 sm:grid-cols-2">
            <Input
              aria-label={t('aiGenerate.missingMetrics.company')}
              placeholder={t('aiGenerate.missingMetrics.company')}
              value={company}
              maxLength={ACHIEVEMENT_FACT_MAX_COMPANY}
              onChange={(e) => {
                setCompany(e.target.value);
                edited('companyInvalid', 'saveFailed');
              }}
              aria-required="true"
              aria-invalid={companyBad}
              aria-describedby={companyBad ? `${uid}-err` : undefined}
            />
            <Input
              aria-label={t('aiGenerate.missingMetrics.roleTitle')}
              placeholder={t('aiGenerate.missingMetrics.roleTitle')}
              value={title}
              maxLength={ACHIEVEMENT_FACT_MAX_TITLE}
              onChange={(e) => {
                setTitle(e.target.value);
                edited('saveFailed');
              }}
            />
          </div>
          <div className="flex gap-2">
            <Input
              aria-label={t('aiGenerate.missingMetrics.question')}
              placeholder={t('aiGenerate.missingMetrics.question')}
              value={text}
              maxLength={ACHIEVEMENT_FACT_MAX_TEXT}
              onChange={(e) => {
                setText(e.target.value);
                edited('required', 'saveFailed');
              }}
              aria-required="true"
              aria-invalid={textBad}
              aria-describedby={textBad ? `${uid}-err` : undefined}
            />
            <Button type="submit" size="sm" disabled={save.isPending}>
              {t('aiGenerate.missingMetrics.save')}
            </Button>
          </div>
          <p id={`${uid}-err`} role="alert" className="text-[11px] text-red-400 empty:hidden">
            {error
              ? t(`aiGenerate.missingMetrics.${error === 'saveFailed' ? 'saveFailed' : error}`)
              : ''}
          </p>
        </form>
      )}
    </li>
  );
}
