import { useTranslation } from '@ajh/translations';

/** The job-board pill (LinkedIn, Indeed, …) shared by the list row and the board card. */
export function BoardTag({ board }: { board: string }) {
  const { t } = useTranslation();
  const name = board.trim();
  if (!name) return null;
  return (
    <span className="shrink-0 rounded-full border border-[var(--border-soft)] bg-foreground/[0.04] px-1.5 py-0.5 text-xs font-semibold uppercase leading-none tracking-wider text-foreground/70">
      {t(`jobs.boards.${name}`, { defaultValue: name })}
    </span>
  );
}
