import { Check } from 'lucide-react';
import { useId, useState } from 'react';

import type { MissingMetric } from '@ajh/shared/ipc';
import {
  ACHIEVEMENT_FACT_MAX_COMPANY,
  ACHIEVEMENT_FACT_MAX_TEXT,
  ACHIEVEMENT_FACT_MAX_TITLE,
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
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!company.trim() || !text.trim()) {
      setError(t('aiGenerate.missingMetrics.required'));
      return;
    }
    setError(null);
    try {
      await save.mutateAsync({ company, title, text });
      setSaved(true);
      onSaved();
    } catch {
      setError(t('aiGenerate.missingMetrics.saveFailed'));
    }
  };

  return (
    <li className="space-y-2 rounded-lg border border-[var(--border-clear)] bg-muted/30 p-3">
      <p className="text-xs leading-relaxed text-foreground/80">{item.bullet}</p>
      {saved ? (
        <p className="flex items-center gap-1.5 text-[11px] text-foreground/60" role="status">
          <Check size={12} className="text-brand" aria-hidden="true" />
          {t('aiGenerate.missingMetrics.saved')}
        </p>
      ) : (
        <div className="space-y-2">
          <div className="grid gap-2 sm:grid-cols-2">
            <Input
              aria-label={t('aiGenerate.missingMetrics.company')}
              placeholder={t('aiGenerate.missingMetrics.company')}
              value={company}
              maxLength={ACHIEVEMENT_FACT_MAX_COMPANY}
              onChange={(e) => setCompany(e.target.value)}
              aria-required="true"
              aria-invalid={!!error && !company.trim()}
              aria-describedby={error ? `${uid}-err` : undefined}
            />
            <Input
              aria-label={t('aiGenerate.missingMetrics.roleTitle')}
              placeholder={t('aiGenerate.missingMetrics.roleTitle')}
              value={title}
              maxLength={ACHIEVEMENT_FACT_MAX_TITLE}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="flex gap-2">
            <Input
              aria-label={t('aiGenerate.missingMetrics.question')}
              placeholder={t('aiGenerate.missingMetrics.question')}
              value={text}
              maxLength={ACHIEVEMENT_FACT_MAX_TEXT}
              onChange={(e) => setText(e.target.value)}
              aria-required="true"
              aria-invalid={!!error && !text.trim()}
              aria-describedby={error ? `${uid}-err` : undefined}
            />
            <Button type="button" size="sm" onClick={() => void submit()} disabled={save.isPending}>
              {t('aiGenerate.missingMetrics.save')}
            </Button>
          </div>
          {error && (
            <p id={`${uid}-err`} role="alert" className="text-[11px] text-red-400">
              {error}
            </p>
          )}
        </div>
      )}
    </li>
  );
}
