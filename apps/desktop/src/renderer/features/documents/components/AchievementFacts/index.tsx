import { Pencil, Plus, Trash2, Trophy } from 'lucide-react';
import { useMemo, useState } from 'react';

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
  // 'new' = add form open; an id = that fact is being edited.
  const [editing, setEditing] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<AchievementFact | null>(null);

  const groups = useMemo(() => {
    const map = new Map<string, AchievementFact[]>();
    for (const f of facts) map.set(roleLabel(f), [...(map.get(roleLabel(f)) ?? []), f]);
    return [...map.entries()];
  }, [facts]);

  const submit = async (req: Parameters<typeof save.mutateAsync>[0]) => {
    try {
      await save.mutateAsync(req);
      setEditing(null);
    } catch {
      /* surfaced through save.isError */
    }
  };
  const form = (fact?: AchievementFact) => (
    <FactForm
      fact={fact}
      saving={save.isPending}
      failed={save.isError}
      onSubmit={(req) => void submit(req)}
      onCancel={() => setEditing(null)}
    />
  );

  return (
    <section aria-labelledby="achievement-facts-title" className="mt-8">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 id="achievement-facts-title" className="text-sm font-semibold text-foreground/85">
          {t('resumes.facts.title')}
        </h2>
        {editing !== 'new' && (
          <Button variant="ghost" size="sm" onClick={() => setEditing('new')} className="gap-1.5">
            <Plus size={12} aria-hidden="true" />
            {t('resumes.facts.add')}
          </Button>
        )}
      </div>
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
                            aria-label={t('resumes.facts.edit')}
                            onClick={() => setEditing(f.id)}
                          >
                            <Pencil size={12} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0"
                            aria-label={t('resumes.facts.delete')}
                            onClick={() => setToDelete(f)}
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
          if (toDelete) remove.mutate(toDelete.id);
          setToDelete(null);
        }}
        title={t('resumes.facts.confirmTitle')}
        description={t('resumes.facts.confirmBody')}
        confirmText={t('resumes.facts.delete')}
        variant="danger"
      />
    </section>
  );
}
