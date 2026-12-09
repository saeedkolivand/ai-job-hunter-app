import { Pencil, Plus, Trash2, Trophy } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';

import type { AchievementFact } from '@ajh/shared/ipc';
import { useTranslation } from '@ajh/translations';
import { Button, ConfirmModal, EmptyState, GlassCard } from '@ajh/ui';

import {
  useAchievementFacts,
  useRemoveAchievementFact,
  useSaveAchievementFact,
} from '@/services/use-achievement-facts';

import { FactForm } from './FactForm';

const roleLabel = (f: AchievementFact) => (f.title ? `${f.company} — ${f.title}` : f.company);

/** Results the user supplied per role (company + title); generation treats them as true. */
export function AchievementFactsSection() {
  const { t } = useTranslation();
  const { data: facts = [] } = useAchievementFacts();
  const save = useSaveAchievementFact();
  const remove = useRemoveAchievementFact();
  // 'new' = add form open; an id = that fact is being edited. Switching is disabled mid-save,
  // so a finishing save can only ever close the editor that started it.
  const [editing, setEditing] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<AchievementFact | null>(null);
  const [deleteFailed, setDeleteFailed] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const groups = useMemo(() => {
    const map = new Map<string, AchievementFact[]>();
    for (const f of facts) map.set(roleLabel(f), [...(map.get(roleLabel(f)) ?? []), f]);
    return [...map.entries()];
  }, [facts]);

  // Resolves after focus returns to the heading (the form that held it unmounts); rejects on failure.
  const submit = async (req: Parameters<typeof save.mutateAsync>[0]) => {
    await save.mutateAsync(req);
    setEditing(null);
    headingRef.current?.focus();
  };
  const form = (fact?: AchievementFact) => (
    <FactForm
      fact={fact}
      saving={save.isPending}
      onSubmit={submit}
      onCancel={() => setEditing(null)}
    />
  );

  return (
    <section aria-labelledby="achievement-facts-title" className="mt-8">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2
          id="achievement-facts-title"
          ref={headingRef}
          tabIndex={-1}
          className="text-sm font-semibold text-foreground/85 outline-none"
        >
          {t('resumes.facts.title')}
        </h2>
        {editing !== 'new' && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setEditing('new')}
            disabled={save.isPending}
            className="gap-1.5"
          >
            <Plus size={12} aria-hidden="true" />
            {t('resumes.facts.add')}
          </Button>
        )}
      </div>
      <p role="alert" className="mb-3 text-[11px] text-red-400 empty:hidden">
        {deleteFailed ? t('resumes.facts.deleteFailed') : ''}
      </p>
      {editing === 'new' && <GlassCard className="mb-3 p-3">{form()}</GlassCard>}
      {facts.length === 0 && editing !== 'new' ? (
        <EmptyState
          icon={Trophy}
          title={t('resumes.facts.empty')}
          description={t('resumes.facts.emptyDesc')}
        />
      ) : (
        <div className="flex flex-col gap-3">
          {groups.map(([label, items]) => (
            <GlassCard key={label} className="p-3">
              <h3 className="mb-2 text-xs font-medium text-foreground/70">{label}</h3>
              <ul className="space-y-2">
                {items.map((f) => (
                  <li key={f.id}>
                    {editing === f.id ? (
                      form(f)
                    ) : (
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs leading-relaxed text-foreground/80">{f.text}</p>
                        <div className="flex shrink-0 gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0"
                            aria-label={t('resumes.facts.editFact', { text: f.text })}
                            disabled={save.isPending}
                            onClick={() => setEditing(f.id)}
                          >
                            <Pencil size={12} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0"
                            aria-label={t('resumes.facts.deleteFact', { text: f.text })}
                            onClick={() => {
                              setDeleteFailed(false);
                              setToDelete(f);
                            }}
                          >
                            <Trash2 size={12} />
                          </Button>
                        </div>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </GlassCard>
          ))}
        </div>
      )}
      <ConfirmModal
        open={toDelete !== null}
        onClose={() => setToDelete(null)}
        onConfirm={() => {
          if (toDelete) remove.mutate(toDelete.id, { onError: () => setDeleteFailed(true) });
          setToDelete(null);
          headingRef.current?.focus();
        }}
        title={t('resumes.facts.confirmTitle')}
        description={t('resumes.facts.confirmBody')}
        confirmText={t('resumes.facts.delete')}
        cancelText={t('resumes.facts.cancel')}
        closeAriaLabel={t('common.close')}
        variant="danger"
      />
    </section>
  );
}
