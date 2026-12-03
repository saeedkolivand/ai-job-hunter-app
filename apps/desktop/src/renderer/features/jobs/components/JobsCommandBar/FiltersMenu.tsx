import { SlidersHorizontal, Trash2 } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';

import { WORK_TYPE_OPTIONS } from '@ajh/shared';
import { TEST_IDS } from '@ajh/test-ids';
import { useTranslation } from '@ajh/translations';
import { Button, Dropdown, Tag } from '@ajh/ui';

import type { PostingsSearchState } from '@/features/jobs/hooks/usePostingsSearch';
import { useSessionStore } from '@/store/session-store';

interface FiltersMenuProps {
  /** Show the work-type control (see `JobsCommandBar`'s `showWorkTypeFilter`). */
  showWorkTypeFilter: boolean;
  /** Ranked search governs the order — sort is disabled while it does. */
  searchState: PostingsSearchState;
  canClear: boolean;
  onClear: () => void;
}

/**
 * "Filters · N" disclosure: sort, hide-agency, work type and the rare
 * destructive Clear live here so the command bar's top line stays quiet.
 * Disclosure pattern (button + aria-expanded panel); closes on Escape or an
 * outside press. The sort Dropdown's list is portalled, so presses inside it
 * count as inside.
 */
export function FiltersMenu({
  showWorkTypeFilter,
  searchState,
  canClear,
  onClear,
}: FiltersMenuProps) {
  const { t } = useTranslation();
  const setJobs = useSessionStore((s) => s.setJobs);
  const sortBy = useSessionStore((s) => s.jobs.sortBy);
  const hideAgency = useSessionStore((s) => s.jobs.hideAgency);
  const workTypes = useSessionStore((s) => s.jobs.workTypes);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const sortId = useId();

  const activeCount =
    (sortBy !== 'newest' ? 1 : 0) + (hideAgency ? 1 : 0) + (workTypes.length > 0 ? 1 : 0);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Element;
      // The sort list is portalled; only its own listbox counts as inside (the job list is a listbox too).
      const inSortList =
        target.closest('[role="listbox"]')?.getAttribute('aria-labelledby') === sortId;
      if (!rootRef.current?.contains(target) && !inSortList) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      // Escape unmounts the focused control; hand focus back to the trigger (not on outside presses).
      triggerRef.current?.focus();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, sortId]);

  return (
    <div ref={rootRef} className="relative">
      <Button
        ref={triggerRef}
        variant="ghost"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((o) => !o)}
      >
        <SlidersHorizontal size={12} />
        {activeCount > 0
          ? t('jobs.commandBar.filtersCount', { count: activeCount })
          : t('jobs.commandBar.filters')}
      </Button>

      {open && (
        <div
          id={panelId}
          role="group"
          aria-label={t('jobs.commandBar.filters')}
          className="absolute left-0 top-full z-30 mt-1 flex w-72 flex-col gap-3 rounded-lg border border-[var(--border-clear)] bg-background p-3 shadow-lg"
        >
          <Dropdown
            id={sortId}
            options={[
              { value: 'newest', label: t('jobs.sortNewest') },
              { value: 'oldest', label: t('jobs.sortOldest') },
              { value: 'company', label: t('jobs.sortCompany') },
            ]}
            value={sortBy}
            onChange={(value) => setJobs({ sortBy: value as 'newest' | 'oldest' | 'company' })}
            placeholder={t('jobs.sort')}
            aria-label={t('jobs.sort')}
            // A ranked search result already IS the order the user asked for;
            // re-sorting it by date/company would fight that ranking silently.
            disabled={searchState === 'results' || searchState === 'noResults'}
          />

          <span data-testid={TEST_IDS.jobs.hideAgencyToggle} className="inline-flex">
            <Tag.CheckableTag checked={hideAgency} onChange={(v) => setJobs({ hideAgency: v })}>
              {t('jobs.filters.hideAgency')}
            </Tag.CheckableTag>
          </span>

          {/* View-only work-type filter — filters postings ALREADY on screen, no
              re-scrape. An active selection keeps the control visible even when
              inert (see `showWorkTypeFilter`), so it can always be cleared. */}
          {showWorkTypeFilter && (
            <span
              role="group"
              aria-label={t('jobs.workType.label')}
              className="inline-flex flex-wrap items-center gap-1"
            >
              {/* Empty set silently means "any" — three identically-unchecked
                  tags read as broken/unset otherwise. */}
              {workTypes.length === 0 && (
                <span className="text-[10px] text-foreground/35">{t('jobs.workType.any')}</span>
              )}
              {WORK_TYPE_OPTIONS.map((opt) => (
                <Tag.CheckableTag
                  key={opt}
                  checked={workTypes.includes(opt)}
                  onChange={(checked) =>
                    setJobs({
                      workTypes: checked ? [...workTypes, opt] : workTypes.filter((w) => w !== opt),
                    })
                  }
                >
                  {t(`jobs.workType.${opt}`)}
                </Tag.CheckableTag>
              ))}
            </span>
          )}

          {canClear && (
            <Button
              variant="ghost"
              onClick={() => {
                setOpen(false);
                onClear();
              }}
              title={t('jobs.clearScrapedJobs')}
            >
              <Trash2 size={12} />
              {t('jobs.clear')}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
