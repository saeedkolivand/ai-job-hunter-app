import { useId } from 'react';

import { useTranslation } from '@ajh/translations';
import { Button, ModalShell } from '@ajh/ui';

import { BOARD_CLOSED_STATUSES } from '@/features/applications/lib/board';

interface ClosedPickerProps {
  open: boolean;
  /** Escape / backdrop / Cancel — a no-op for the application. */
  onClose: () => void;
  onPick: (status: (typeof BOARD_CLOSED_STATUSES)[number]) => void;
}

/** Asks HOW a pursuit ended when a card is dropped on the aggregated Closed column. */
export function ClosedPicker({ open, onClose, onPick }: ClosedPickerProps) {
  const { t } = useTranslation();
  const titleId = useId();
  return (
    <ModalShell open={open} onClose={onClose} ariaLabelledby={titleId} maxWidth="max-w-sm">
      <div className="space-y-1 border-b border-[var(--border-soft)] px-5 py-4">
        <h2 id={titleId} className="text-sm font-semibold text-foreground/90">
          {t('applications.board.pickerTitle')}
        </h2>
        <p className="text-xs text-foreground/70">{t('applications.board.pickerDesc')}</p>
      </div>
      <div className="flex flex-col gap-2 px-5 py-4">
        {BOARD_CLOSED_STATUSES.map((status) => (
          <Button key={status} onClick={() => onPick(status)}>
            {t(`applications.status.${status}` as const)}
          </Button>
        ))}
        <Button variant="ghost" onClick={onClose}>
          {t('applications.board.pickerCancel')}
        </Button>
      </div>
    </ModalShell>
  );
}
