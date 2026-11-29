import { ChevronDown, ChevronRight } from 'lucide-react';

import type { Application } from '@ajh/shared';
import { useTranslation } from '@ajh/translations';
import { Button, cn } from '@ajh/ui';

import { BoardCard } from './BoardCard';

interface BoardColumnProps {
  id: string;
  label: string;
  applications: readonly Application[];
  /** Closed column only: `undefined` means the column is not collapsible. */
  collapsed?: boolean;
  onToggle?: () => void;
  draggingId: string | null;
  highlightId?: string | null;
  isOver: boolean;
  onOver: (over: boolean) => void;
  onDropHere: () => void;
  onMove: (application: Application, status: string) => void;
  onDragStart: (id: string) => void;
  onDragEnd: () => void;
}

/** A labelled drop region: header with count + vertically scrolling cards. */
export function BoardColumn({
  id,
  label,
  applications,
  collapsed,
  onToggle,
  draggingId,
  highlightId,
  isOver,
  onOver,
  onDropHere,
  onMove,
  onDragStart,
  onDragEnd,
}: BoardColumnProps) {
  const { t } = useTranslation();
  const showCards = !collapsed;

  return (
    <section
      aria-label={t('applications.board.columnAria', { stage: label, count: applications.length })}
      data-board-column={id}
      onDragOver={(e) => {
        if (!draggingId) return;
        e.preventDefault();
        onOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) onOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        onOver(false);
        onDropHere();
      }}
      className={cn(
        'flex min-w-0 flex-col rounded-xl bg-foreground/[0.03] p-2 ring-1 ring-inset ring-transparent',
        isOver && 'ring-brand/60'
      )}
    >
      <div className="mb-2 flex items-center gap-1 px-1 text-xs font-semibold uppercase tracking-wider text-foreground/70">
        {onToggle && (
          <Button
            variant="unstyled"
            onClick={onToggle}
            aria-expanded={showCards}
            aria-label={t('applications.board.toggleClosed')}
            className="-ml-1 flex min-h-6 min-w-6 items-center justify-center rounded-md p-1"
          >
            {showCards ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
          </Button>
        )}
        <h3 className="min-w-0 flex-1 truncate">{label}</h3>
        <span className="rounded-full bg-foreground/10 px-1.5 py-0.5 text-xs font-normal normal-case tracking-normal">
          {applications.length}
        </span>
      </div>
      {showCards && (
        <div className="max-h-[60vh] min-h-12 space-y-2 overflow-y-auto">
          {applications.map((app) => (
            <BoardCard
              key={app.id}
              application={app}
              showStatus={collapsed !== undefined}
              dragging={draggingId === app.id}
              highlighted={highlightId === app.id}
              onMove={(status) => onMove(app, status)}
              onDragStart={() => onDragStart(app.id)}
              onDragEnd={onDragEnd}
            />
          ))}
        </div>
      )}
    </section>
  );
}
