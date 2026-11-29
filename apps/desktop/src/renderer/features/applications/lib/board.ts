import { type Application, APPLICATION_STAGES, type ApplicationStatus } from '@ajh/shared';

/** Layouts offered on the Applications page. `list` is the default. */
export const APPLICATION_VIEWS = ['list', 'board'] as const;
export type ApplicationView = (typeof APPLICATION_VIEWS)[number];

/** Narrow an arbitrary persisted value back to a known view (defaults to `list`). */
export function toApplicationView(value: string | null | undefined): ApplicationView {
  return (APPLICATION_VIEWS as readonly string[]).includes(value ?? '')
    ? (value as ApplicationView)
    : 'list';
}

/**
 * Stages folded into the single collapsed "Closed" board column. The registry
 * has no flag for "closed without success", so this is the one board-specific
 * decision; the funnel columns are everything else, in registry order.
 */
export const BOARD_CLOSED_STATUSES = [
  'rejected',
  'ghosted',
  'withdrawn',
] as const satisfies readonly ApplicationStatus[];

const isClosedStatus = (status: string): boolean =>
  (BOARD_CLOSED_STATUSES as readonly string[]).includes(status);

/** Funnel columns: every registry stage that is not a closed one, registry order. */
export const BOARD_FUNNEL_STAGES = APPLICATION_STAGES.filter((s) => !isClosedStatus(s.id));

/** Id of the aggregated column. Not a status, so it can never collide with one. */
export const BOARD_CLOSED_COLUMN = 'closed';

/** The board column an application sits in: its own status, or `closed`. */
export function boardColumnOf(status: string): string {
  return isClosedStatus(status) ? BOARD_CLOSED_COLUMN : status;
}

/** Applications grouped per column id (funnel ids + `closed`), input order kept. */
export function groupByColumn(applications: readonly Application[]): Map<string, Application[]> {
  const groups = new Map<string, Application[]>(
    [...BOARD_FUNNEL_STAGES.map((s) => s.id as string), BOARD_CLOSED_COLUMN].map((id) => [id, []])
  );
  for (const app of applications) groups.get(boardColumnOf(app.status))?.push(app);
  return groups;
}
