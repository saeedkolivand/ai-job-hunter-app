import { useEffect, useRef } from 'react';
import { useNavigate } from '@tanstack/react-router';

import { type Application, APPLICATION_STAGES } from '@ajh/shared';
import { useTranslation } from '@ajh/translations';
import { ActionMenu, Button, cn, Tag } from '@ajh/ui';

import { BoardTag } from '@/features/applications/components/BoardTag';

interface BoardCardProps {
  application: Application;
  /** Closed-column cards carry their own status, since the column hides it. */
  showStatus: boolean;
  dragging: boolean;
  /** The deep-linked application: marked like the list row and scrolled into view. */
  highlighted?: boolean;
  onMove: (status: string) => void;
  onDragStart: () => void;
  onDragEnd: () => void;
}

/** One draggable application on the board. Drag is an enhancement over "Move to…". */
export function BoardCard({
  application,
  showStatus,
  dragging,
  highlighted = false,
  onMove,
  onDragStart,
  onDragEnd,
}: BoardCardProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const title = application.title || t('applications.row.noTitle');

  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (highlighted) ref.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [highlighted]);

  const open = () => {
    void navigate({
      to: '/applications/$id',
      params: { id: application.id },
      search: { from: 'applications' },
    });
  };

  return (
    <article
      ref={ref}
      draggable
      data-highlighted={highlighted ? 'true' : undefined}
      data-board-card={application.id}
      onDragStart={(e) => {
        // WebKit-based webviews refuse to start a drag without payload data.
        e.dataTransfer.setData('text/plain', application.id);
        e.dataTransfer.effectAllowed = 'move';
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      className={cn(
        'surface-card flex cursor-grab items-start gap-2 rounded-xl px-3 py-2 transition-colors hover:bg-foreground/[0.03]',
        dragging && 'opacity-50',
        highlighted && 'ring-2 ring-brand/60'
      )}
    >
      <div className="min-w-0 flex-1 space-y-1">
        {/* The title is the card's own button, so no control nests inside another. */}
        <Button
          variant="unstyled"
          data-board-open
          aria-label={t('applications.detail.openAria', { title })}
          onClick={open}
          title={title}
          className="block w-full truncate text-left text-sm font-semibold text-foreground/95"
        >
          {title}
        </Button>
        <span className="block truncate text-xs text-foreground/70">{application.company}</span>
        <div className="flex flex-wrap items-center gap-1">
          <BoardTag board={application.board} />
          {showStatus && (
            <Tag
              color="default"
              className="shrink-0 rounded-full px-1.5 py-0.5 text-xs uppercase tracking-wider"
            >
              {t(`applications.status.${application.status}` as const)}
            </Tag>
          )}
        </div>
      </div>
      <ActionMenu
        label={t('applications.board.moveToAria', { title })}
        items={APPLICATION_STAGES.filter((s) => s.id !== application.status).map((s) => ({
          label: t('applications.board.moveToStage', {
            stage: t(`applications.status.${s.id}` as const),
          }),
          onSelect: () => onMove(s.id),
        }))}
      />
    </article>
  );
}
