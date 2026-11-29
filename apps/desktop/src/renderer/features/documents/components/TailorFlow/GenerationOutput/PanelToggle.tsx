import type { ReactNode } from 'react';

import { Button, cn } from '@ajh/ui';

import { panelId, type PanelKey } from './useOutputPanels';

interface PanelToggleProps {
  panel: PanelKey;
  open: boolean;
  onToggle: (panel: PanelKey) => void;
  icon?: ReactNode;
  children: ReactNode;
  testId?: string;
}

/** Toolbar button that opens/closes one results panel; `aria-controls` only while that panel is rendered. */
export function PanelToggle({ panel, open, onToggle, icon, children, testId }: PanelToggleProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      data-testid={testId}
      aria-expanded={open}
      aria-controls={open ? panelId(panel) : undefined}
      onClick={() => onToggle(panel)}
      className={cn(
        'h-auto gap-1.5 rounded-full border px-2.5 py-1 text-[11px]',
        open
          ? 'border-brand/40 bg-brand/10 text-brand-soft'
          : 'border-foreground/10 text-foreground/70 hover:text-foreground/90'
      )}
    >
      {icon}
      {children}
    </Button>
  );
}
