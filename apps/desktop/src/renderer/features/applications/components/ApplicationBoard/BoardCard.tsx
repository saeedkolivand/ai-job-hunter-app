import { useNavigate } from '@tanstack/react-router';

import { type Application, APPLICATION_STAGES } from '@ajh/shared';
import { useTranslation } from '@ajh/translations';
import { ActionMenu, cn, Tag } from '@ajh/ui';

import { BoardTag } from '@/features/applications/components/BoardTag';

interface BoardCardProps {
  application: Application;
  /** Closed-column cards carry their own status, since the column hides it. */
  showStatus: boolean;
  dragging: boolean;
  onMove: (status: string) => void;
  onDragStart: () => void;
  onDragEnd: () => void;
}

const stop = (e: React.SyntheticEvent) => e.stopPropagation();

/** One draggable application on the board. Drag is an enhancement over "Move to…". */
export function BoardCard({
  application,
  showStatus,
  dragging,
  onMove,
  onDragStart,
  onDragEnd,
}: BoardCardProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const title = application.title || t('applications.row.noTitle');

  const open = () => {
    void navigate({
      to: '/applications/$id',
      params: { id: application.id },
      search: { from: 'applications' },
    });
  };

  return (
    <div
      role="button"
      tabIndex={0}
      draggable
      data-board-card={application.id}
      aria-label={t('applications.detail.openAria', { title })}
      onClick={open}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open();
        }
      }}
      onDragStart={(e) => {
        // WebKit-based webviews refuse to start a drag without payload data.
        e.dataTransfer.setData('text/plain', application.id);
        e.dataTransfer.effectAllowed = 'move';
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      className={cn(
        'surface-card flex cursor-grab items-start gap-2 rounded-xl px-3 py-2 transition-colors hover:bg-foreground/[0.03]',
        dragging && 'opacity-50'
      )}
    >
      <div className="min-w-0 flex-1 space-y-1">
        <span className="block truncate text-sm font-semibold text-foreground/95" title={title}>
          {title}
        </span>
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
      {/* Stop propagation so opening the menu never navigates to the detail page. */}
      <div onClick={stop} onKeyDown={stop} role="presentation">
        <ActionMenu
          label={t('applications.board.moveToAria', { title })}
          items={APPLICATION_STAGES.filter((s) => s.id !== application.status).map((s) => ({
            label: t('applications.board.moveToStage', {
              stage: t(`applications.status.${s.id}` as const),
            }),
            onSelect: () => onMove(s.id),
          }))}
        />
      </div>
    </div>
  );
}
