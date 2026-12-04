import { useRef } from 'react';

import { SPLIT_MAX_PX, SPLIT_MIN_PX } from '../constants';

interface Props {
  width: number;
  label: string;
  onChange: (px: number) => void;
  onReset: () => void;
}

const KEY_STEP = 24;

/** Draggable vertical splitter between the list and the map (keyboard: arrows, double-click resets). */
export function SplitDivider({ width, label, onChange, onReset }: Props) {
  const drag = useRef<{ x: number; width: number } | null>(null);
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuemin={SPLIT_MIN_PX}
      aria-valuemax={SPLIT_MAX_PX}
      aria-valuenow={width}
      tabIndex={0}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        drag.current = { x: e.clientX, width };
      }}
      onPointerMove={(e) => {
        if (drag.current) onChange(drag.current.width + e.clientX - drag.current.x);
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
      onDoubleClick={onReset}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') onChange(width - KEY_STEP);
        else if (e.key === 'ArrowRight') onChange(width + KEY_STEP);
        else if (e.key === 'Home') onReset();
        else return;
        e.preventDefault();
      }}
      className="group hidden w-3 shrink-0 cursor-col-resize touch-none select-none items-center justify-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-background lg:flex"
    >
      <i className="h-11 w-1 rounded-full bg-foreground/20 transition-[height,background-color] duration-200 group-hover:h-16 group-hover:bg-brand group-focus-visible:h-16 group-focus-visible:bg-brand motion-reduce:transition-none" />
    </div>
  );
}
