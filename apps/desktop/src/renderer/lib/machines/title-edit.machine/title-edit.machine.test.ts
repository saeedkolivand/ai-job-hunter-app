import { describe, expect, it } from 'vitest';

import { isBusy, transition } from '@/lib/machine';

import { titleEditMachine as m } from './title-edit.machine';

describe('titleEditMachine', () => {
  it('walks view → editing → saving → view', () => {
    const editing = transition(m, 'view', 'EDIT');
    const saving = transition(m, editing, 'SAVE');
    expect([editing, saving, transition(m, saving, 'DONE')]).toEqual(['editing', 'saving', 'view']);
  });

  it('returns to editing when a save fails, and is busy only while saving', () => {
    expect(transition(m, 'saving', 'FAIL')).toBe('editing');
    expect(isBusy(m, 'saving')).toBe(true);
    expect(isBusy(m, 'editing')).toBe(false);
  });

  it('ignores cancel and edit while saving', () => {
    expect(transition(m, 'saving', 'CANCEL')).toBe('saving');
    expect(transition(m, 'saving', 'EDIT')).toBe('saving');
  });
});
