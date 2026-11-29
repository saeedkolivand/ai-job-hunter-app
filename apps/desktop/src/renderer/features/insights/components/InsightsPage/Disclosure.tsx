import { type ReactNode, useId, useState } from 'react';

import { Button } from '@ajh/ui';

/** A labelled show/hide toggle; the content is not rendered while collapsed. */
export function Disclosure({
  label,
  hideLabel = label,
  children,
}: {
  label: string;
  hideLabel?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  return (
    <div className="space-y-3">
      <Button
        variant="ghost"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? hideLabel : label}
      </Button>
      {open && <div id={panelId}>{children}</div>}
    </div>
  );
}
