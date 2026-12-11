import { useTranslation } from '@ajh/translations';
import { Button, cn } from '@ajh/ui';

import type { BaseResumeRole } from '@/hooks/useBaseResumes';

import { effectiveRoleIds, toggleRole } from './role-filter';

interface Props {
  roles: readonly BaseResumeRole[];
  /** The selected role ids; `null` = every role. */
  selected: readonly string[] | null;
  onChange: (next: string[] | null) => void;
}

/**
 * Multi-select of base résumés (roles). Hidden below two roles — nothing to filter.
 * Each role is a toggle (`aria-pressed`); the default is every role.
 */
export function RoleFilter({ roles, selected, onChange }: Props) {
  const { t } = useTranslation();
  if (roles.length < 2) return null;
  const active = effectiveRoleIds(roles, selected);
  return (
    <div role="group" aria-label={t('autopilot.roleFilter.label')} className="flex flex-wrap gap-1">
      {roles.map((r) => (
        <Button
          key={r.id}
          aria-pressed={active.has(r.id)}
          onClick={() => onChange(toggleRole(roles, selected, r.id))}
          className={cn(
            'h-auto max-w-[12rem] truncate rounded-full border px-2 py-0.5 text-[10px] font-semibold',
            active.has(r.id)
              ? 'border-brand/40 bg-brand/10 text-brand-soft'
              : 'border-[var(--border-clear)] bg-card text-foreground/45 hover:bg-muted hover:text-foreground/70'
          )}
        >
          {r.title}
        </Button>
      ))}
    </div>
  );
}
