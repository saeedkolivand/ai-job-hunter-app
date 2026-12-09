import { type ReactNode, useId } from 'react';

import { ModalShell } from '@ajh/ui';

import type { ViewerItem } from './types';
import { ViewerContent } from './ViewerContent';

export type { ViewerItem } from './types';

interface DocumentViewerProps {
  open: boolean;
  onClose: () => void;
  /** Sibling documents the user can step through (a single item hides paging). */
  items: ViewerItem[];
  index: number;
  onIndexChange: (index: number) => void;
  /** Optional per-item action row under the pages. */
  renderActions?: (item: ViewerItem) => ReactNode;
}

/**
 * Shared full-size document viewer: every page of the current item, fit-to-width
 * with zoom, and prev/next across `items` without closing. Used by the template
 * gallery and the generated-document preview.
 */
export function DocumentViewer({
  open,
  onClose,
  items,
  index,
  onIndexChange,
  renderActions,
}: DocumentViewerProps) {
  const titleId = useId();
  return (
    <ModalShell
      open={open}
      onClose={onClose}
      maxWidth="max-w-5xl"
      className="h-[calc(100vh-2rem)]"
      ariaLabelledby={titleId}
    >
      <ViewerContent
        items={items}
        index={index}
        onIndexChange={onIndexChange}
        onClose={onClose}
        titleId={titleId}
        renderActions={renderActions}
      />
    </ModalShell>
  );
}
