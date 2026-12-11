import { createMachine } from '@/lib/machine';

/**
 * Inline rename: `view` → `editing` → `saving` → `view`. A rejected save returns
 * to `editing` (draft kept, retryable); Escape leaves `editing` for `view`.
 */
export type TitleEditState = 'view' | 'editing' | 'saving';

export type TitleEditEvent = 'EDIT' | 'SAVE' | 'DONE' | 'FAIL' | 'CANCEL';

export const titleEditMachine = createMachine<TitleEditState, TitleEditEvent>({
  transitions: {
    view: { EDIT: 'editing' },
    editing: { SAVE: 'saving', DONE: 'view', CANCEL: 'view' },
    saving: { DONE: 'view', FAIL: 'editing' },
  },
  busyStates: ['saving'],
});
