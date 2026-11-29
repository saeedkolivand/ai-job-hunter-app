import { useEffect, useMemo, useRef, useState } from 'react';

import type { Application } from '@ajh/shared';
import { useTranslation } from '@ajh/translations';

import {
  BOARD_CLOSED_COLUMN,
  BOARD_FUNNEL_STAGES,
  boardColumnOf,
  groupByColumn,
} from '@/features/applications/lib/board';
import { useSetApplicationStatus } from '@/services/use-applications';

import { BoardColumn } from './BoardColumn';
import { ClosedPicker } from './ClosedPicker';

interface ApplicationBoardProps {
  /** Already filtered + sorted by the page, so the board shows what the list shows. */
  applications: readonly Application[];
  /** A deep-linked application: its column is opened even when that is the collapsed Closed one. */
  highlightId?: string | null;
}

/**
 * Kanban view of the Applications page. A card changes stage through the SAME
 * `useSetApplicationStatus` mutation the list row's dropdown uses, whether it is
 * dragged onto a column or moved with the card's keyboard-reachable menu.
 */
export function ApplicationBoard({ applications, highlightId }: ApplicationBoardProps) {
  const { t } = useTranslation();
  const setStatus = useSetApplicationStatus();
  const columns = useMemo(() => groupByColumn(applications), [applications]);

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overColumn, setOverColumn] = useState<string | null>(null);
  const [closedCollapsed, setClosedCollapsed] = useState(true);
  const [pickerFor, setPickerFor] = useState<Application | null>(null);
  const [statusError, setStatusError] = useState(false);
  // The card that just moved: a move re-parents it into another column, which
  // unmounts the focused node, so focus is handed to the card's new home.
  const [focusAfter, setFocusAfter] = useState<{ id: string; status: string } | null>(null);

  // A deep-link to a rejected/ghosted application must not stay hidden in the collapsed
  // Closed column. Expands once per highlight target, so a manual collapse sticks.
  const expandedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!highlightId || expandedFor.current === highlightId) return;
    const target = applications.find((a) => a.id === highlightId);
    if (!target) return;
    expandedFor.current = highlightId;
    if (boardColumnOf(target.status) === BOARD_CLOSED_COLUMN) setClosedCollapsed(false);
  }, [highlightId, applications]);

  // The handoff waits for the data to REFLECT the move: until the application's
  // column equals the destination the effect leaves `focusAfter` alone, so a
  // re-render before the refetch (the page passes a fresh array every render)
  // cannot clear it early. If the card vanished (a filter hid it) there is
  // nothing to focus and it clears.
  useEffect(() => {
    if (!focusAfter) return;
    const app = applications.find((a) => a.id === focusAfter.id);
    if (app && boardColumnOf(app.status) !== boardColumnOf(focusAfter.status)) return;
    if (app) {
      // Compare the attribute instead of building a selector: an id is record data, and a
      // quote or bracket in it would make `querySelector` throw and take the page down.
      const card = Array.from(document.querySelectorAll<HTMLElement>('[data-board-card]')).find(
        (el) => el.dataset.boardCard === focusAfter.id
      );
      card?.querySelector<HTMLElement>('[data-board-open]')?.focus();
    }
    setFocusAfter(null);
  }, [focusAfter, applications]);

  const move = (app: Application, status: string) => {
    // Same guard as the row dropdown: a re-pick of the current stage is not a transition.
    if (status === app.status) return;
    setStatusError(false);
    if (boardColumnOf(status) === BOARD_CLOSED_COLUMN) setClosedCollapsed(false);
    // `mutateAsync` per call: TanStack v5 runs `mutate`'s per-call callbacks only for the
    // LATEST call, so an earlier concurrent move's failure would otherwise be silent.
    setStatus
      .mutateAsync({ id: app.id, status })
      .then(() => setFocusAfter({ id: app.id, status }))
      // A failed move never installed a handoff, and must not clear a concurrent move's.
      .catch(() => setStatusError(true));
  };

  const dropOn = (columnId: string) => {
    const app = applications.find((a) => a.id === draggingId);
    setDraggingId(null);
    if (!app || boardColumnOf(app.status) === columnId) return;
    if (columnId === BOARD_CLOSED_COLUMN) setPickerFor(app);
    else move(app, columnId);
  };

  const columnProps = (id: string) => ({
    id,
    applications: columns.get(id) ?? [],
    draggingId,
    highlightId,
    isOver: overColumn === id,
    onOver: (over: boolean) => setOverColumn((cur) => (over ? id : cur === id ? null : cur)),
    onDropHere: () => dropOn(id),
    onMove: move,
    onDragStart: setDraggingId,
    onDragEnd: () => {
      setDraggingId(null);
      setOverColumn(null);
    },
  });

  return (
    <div className="space-y-2">
      {statusError && (
        <p role="alert" className="text-xs text-red-400">
          {t('applications.row.statusError')}
        </p>
      )}
      <div className="grid grid-cols-2 items-start gap-3 lg:grid-cols-4 2xl:grid-cols-7">
        {BOARD_FUNNEL_STAGES.map((stage) => (
          <BoardColumn
            key={stage.id}
            {...columnProps(stage.id)}
            label={t(`applications.stages.${stage.id}` as const)}
          />
        ))}
        <BoardColumn
          {...columnProps(BOARD_CLOSED_COLUMN)}
          label={t('applications.board.closed')}
          collapsed={closedCollapsed}
          onToggle={() => setClosedCollapsed((c) => !c)}
        />
      </div>
      <ClosedPicker
        open={pickerFor !== null}
        onClose={() => setPickerFor(null)}
        onPick={(status) => {
          if (pickerFor) move(pickerFor, status);
          setPickerFor(null);
        }}
      />
    </div>
  );
}
