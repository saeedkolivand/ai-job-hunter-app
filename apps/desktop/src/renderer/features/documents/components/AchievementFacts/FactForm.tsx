import { useId, useState } from 'react';

import type { AchievementFact, AchievementFactSaveRequest } from '@ajh/shared/ipc';
import {
  ACHIEVEMENT_FACT_MAX_COMPANY,
  ACHIEVEMENT_FACT_MAX_TEXT,
  ACHIEVEMENT_FACT_MAX_TITLE,
  ACHIEVEMENT_FACT_MIN_COMPANY,
} from '@ajh/shared/schemas';
import { useTranslation } from '@ajh/translations';
import { Button, Input } from '@ajh/ui';

type FormError = 'companyInvalid' | 'required' | 'saveFailed';

/** Add (no `fact`) or edit one achievement fact. `onSubmit` rejects when the save fails. */
export function FactForm({
  fact,
  saving,
  onSubmit,
  onCancel,
}: {
  fact?: AchievementFact;
  saving: boolean;
  onSubmit: (req: AchievementFactSaveRequest) => Promise<void>;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const uid = useId();
  const [company, setCompany] = useState(fact?.company ?? '');
  const [title, setTitle] = useState(fact?.title ?? '');
  const [text, setText] = useState(fact?.text ?? '');
  // Local, so it dies with the form (cancel / switching to another row).
  const [error, setError] = useState<FormError | null>(null);
  const companyBad = error === 'companyInvalid';
  const textBad = error === 'required' || error === 'saveFailed';

  const edited = (...kinds: FormError[]) => setError((e) => (e && kinds.includes(e) ? null : e));

  const submit = async () => {
    if (company.trim().length < ACHIEVEMENT_FACT_MIN_COMPANY) return setError('companyInvalid');
    if (!text.trim()) return setError('required');
    setError(null);
    try {
      await onSubmit({ id: fact?.id, company, title, text });
    } catch {
      setError('saveFailed');
    }
  };

  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <div className="grid gap-2 sm:grid-cols-2">
        <Input
          aria-label={t('resumes.facts.company')}
          placeholder={t('resumes.facts.company')}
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
          aria-label={t('resumes.facts.roleTitle')}
          placeholder={t('resumes.facts.roleTitle')}
          value={title}
          maxLength={ACHIEVEMENT_FACT_MAX_TITLE}
          onChange={(e) => {
            setTitle(e.target.value);
            edited('saveFailed');
          }}
        />
      </div>
      <Input
        aria-label={t('resumes.facts.text')}
        placeholder={t('resumes.facts.text')}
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
      <p id={`${uid}-err`} role="alert" className="text-[11px] text-red-400 empty:hidden">
        {error ? t(`resumes.facts.${error}`) : ''}
      </p>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel} disabled={saving}>
          {t('resumes.facts.cancel')}
        </Button>
        <Button type="submit" size="sm" disabled={saving}>
          {t('resumes.facts.save')}
        </Button>
      </div>
    </form>
  );
}
