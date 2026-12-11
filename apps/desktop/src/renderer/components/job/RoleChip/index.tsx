import { useTranslation } from '@ajh/translations';
import { Tag } from '@ajh/ui';

/**
 * "<role> · <score>" — the base résumé a job was scored against and its score. The caller
 * decides whether to render it: show it only when more than one base résumé exists,
 * otherwise there is nothing to tell apart.
 */
export function RoleChip({ title, score }: { title: string; score: number }) {
  const { t } = useTranslation();
  return (
    <Tag className="max-w-[12rem] truncate rounded-full px-2 py-0.5 text-[10px] font-semibold">
      {t('jobs.roleChip', { title, score })}
    </Tag>
  );
}
