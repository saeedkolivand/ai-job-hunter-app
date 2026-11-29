import { useState } from 'react';

import { useTranslation } from '@ajh/translations';
import { Button, GlassCard } from '@ajh/ui';

export interface ToolCardSpec<K extends string> {
  key: K;
  title: string;
  desc: string;
  count?: number;
  disabled?: boolean;
  hint?: string;
}

/** A request from outside (the header's Next step) to open one tool; `id` re-fires the same tool. */
export interface ToolRequest<K extends string> {
  tool: K;
  id: number;
}

/**
 * Which tool of a tab is open (one at a time). Follows an external {@link ToolRequest}
 * during render (not an effect) so a request while the tab is already showing applies.
 */
export function useOpenTool<K extends string>(request?: ToolRequest<K>) {
  const [open, setOpen] = useState<K | null>(request?.tool ?? null);
  const [seen, setSeen] = useState(request?.id);
  if (request && request.id !== seen) {
    setSeen(request.id);
    setOpen(request.tool);
  }
  return [open, setOpen] as const;
}

/** A row of tool cards (title, one-line description, Open/Close); wraps at narrow widths. */
export function ToolCards<K extends string>({
  cards,
  open,
  onToggle,
}: {
  cards: ToolCardSpec<K>[];
  open: K | null;
  onToggle: (key: K) => void;
}) {
  const { t } = useTranslation();
  return (
    <ul className="m-0 flex list-none flex-wrap gap-4 p-0">
      {cards.map((c) => {
        const isOpen = open === c.key;
        return (
          <li key={c.key} className="min-w-[220px] flex-1 basis-[220px]">
            <GlassCard className="flex h-full flex-col gap-3">
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-foreground/90">
                  {c.title}
                  {c.count ? (
                    <span className="ml-2 rounded-full bg-brand/15 px-1.5 py-0.5 text-xs font-normal text-brand-soft">
                      {c.count}
                    </span>
                  ) : null}
                </h3>
                <p className="text-sm text-foreground/70">{c.desc}</p>
                {c.disabled && c.hint && <p className="text-sm text-foreground/60">{c.hint}</p>}
              </div>
              <Button
                variant="glass"
                className="mt-auto self-start"
                disabled={c.disabled}
                aria-expanded={isOpen}
                aria-label={`${isOpen ? t('applications.detail.tools.close') : t('applications.detail.tools.open')}: ${c.title}`}
                onClick={() => onToggle(c.key)}
              >
                {isOpen
                  ? t('applications.detail.tools.close')
                  : t('applications.detail.tools.open')}
              </Button>
            </GlassCard>
          </li>
        );
      })}
    </ul>
  );
}
