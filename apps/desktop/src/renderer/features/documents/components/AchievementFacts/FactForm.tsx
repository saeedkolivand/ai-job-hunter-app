import { useId, useState } from 'react';

import type { AchievementFact, AchievementFactSaveRequest } from '@ajh/shared/ipc';
import {
  ACHIEVEMENT_FACT_MAX_COMPANY,
  ACHIEVEMENT_FACT_MAX_TEXT,
  ACHIEVEMENT_FACT_MAX_TITLE,
} from '@ajh/shared/schemas';
import { useTranslation } from '@ajh/translations';
import { Button, Input } from '@ajh/ui';

/** Add (no `fact`) or edit one achievement fact. Company and text are required. */
export function FactForm({
  fact,
  saving,
  failed,
  onSubmit,
  onCancel,
}: {
  fact?: AchievementFact;
  saving: boolean;
  failed: boolean;
  onSubmit: (req: AchievementFactSaveRequest) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const uid = useId();
  const [company, setCompany] = useState(fact?.company ?? '');
  const [title, setTitle] = useState(fact?.title ?? '');
  const [text, setText] = useState(fact?.text ?? '');
  const [invalid, setInvalid] = useState(false);

  const submit = () => {
    if (!company.trim() || !text.trim()) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    onSubmit({ id: fact?.id, company, title, text });
  };

  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="grid gap-2 sm:grid-cols-2">
        <Input
          aria-label={t('resumes.facts.company')}
          placeholder={t('resumes.facts.company')}
          value={company}
          maxLength={ACHIEVEMENT_FACT_MAX_COMPANY}
          onChange={(e) => setCompany(e.target.value)}
          aria-required="true"
          aria-invalid={invalid && !company.trim()}
          aria-describedby={invalid ? `${uid}-err` : undefined}
        />
        <Input
          aria-label={t('resumes.facts.roleTitle')}
          placeholder={t('resumes.facts.roleTitle')}
          value={title}
          maxLength={ACHIEVEMENT_FACT_MAX_TITLE}
          onChange={(e) => setTitle(e.target.value)}
        />
      </div>
      <Input
        aria-label={t('resumes.facts.text')}
        placeholder={t('resumes.facts.text')}
        value={text}
        maxLength={ACHIEVEMENT_FACT_MAX_TEXT}
        onChange={(e) => setText(e.target.value)}
        aria-required="true"
        aria-invalid={invalid && !text.trim()}
        aria-describedby={invalid ? `${uid}-err` : undefined}
      />
      {(invalid || failed) && (
        <p id={`${uid}-err`} role="alert" className="text-[11px] text-red-400">
          {invalid ? t('resumes.facts.required') : t('resumes.facts.saveFailed')}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" size="sm" disabled={saving}>
          {t('resumes.facts.save')}
        </Button>
      </div>
    </form>
  );
}
