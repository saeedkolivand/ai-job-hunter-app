import type { BaseResumeRole } from '@/hooks/useBaseResumes';

/**
 * Toggle `id` in the selection. Selecting every role — or deselecting the last one —
 * collapses to `null` (all), so the filter can never hide the whole list.
 */
export function toggleRole(
  roles: readonly BaseResumeRole[],
  selected: readonly string[] | null,
  id: string
): string[] | null {
  const current = new Set(selected ?? roles.map((r) => r.id));
  if (current.has(id)) current.delete(id);
  else current.add(id);
  const next = roles.map((r) => r.id).filter((rid) => current.has(rid));
  return next.length === 0 || next.length === roles.length ? null : next;
}

/**
 * Keep the rows whose base résumé is selected. No selection, fewer than two roles, or a
 * selection naming only deleted résumés shows everything; a row with no recorded base
 * résumé (found before roles existed) always stays.
 */
export function filterByRole<T extends { baseResumeId?: string }>(
  rows: readonly T[],
  roles: readonly BaseResumeRole[],
  selected: readonly string[] | null
): readonly T[] {
  if (!selected || roles.length < 2) return rows;
  const live = selected.filter((id) => roles.some((r) => r.id === id));
  if (live.length === 0) return rows;
  const keep = new Set(live);
  return rows.filter((r) => !r.baseResumeId || keep.has(r.baseResumeId));
}
