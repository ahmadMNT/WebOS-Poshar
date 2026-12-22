import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { isRtl } from '../i18n';
import { focusedByPointer } from '../nav/focus';

interface Props<T> {
  items: T[];
  keyOf: (item: T) => string;
  render: (item: T, index: number) => ComponentChildren;
  cellWidth: number;
  cellHeight: number;
  gap: number;
  /** Cards that fit on screen. */
  visible: number;
  zone: string;
}

/** A single sideways-scrolling row that only draws the cards near the screen. */
export function Shelf<T>({ items, keyOf, render, cellWidth, cellHeight, gap, visible, zone }: Props<T>) {
  const [first, setFirst] = useState(0);
  const start = Math.max(0, Math.min(first, items.length - 1));
  const step = cellWidth + gap;
  const rtl = isRtl();
  const show = (index: number) =>
    setFirst((current) => (index < current ? index : index >= current + visible ? index - visible + 1 : current));

  const from = Math.max(0, start - 1);
  return (
    <div class="shelf" data-zone={zone} style={{ height: `${cellHeight + 20}px` }}>
      <div class="shelf-inner" style={{ transform: `translateX(${(rtl ? 1 : -1) * start * step}px)` }}>
        {items.slice(from, start + visible + 2).map((item, offset) => {
          const index = from + offset;
          return (
            <div
              key={keyOf(item)}
              data-key={keyOf(item)}
              class={index < start ? 'cell gone' : 'cell'}
              data-off={index < start || index >= start + visible ? '' : undefined}
              style={{
                [rtl ? 'right' : 'left']: `${20 + index * step}px`,
                top: '10px',
                width: `${cellWidth}px`,
                height: `${cellHeight}px`,
              }}
              // Hovering with the pointer highlights a card without moving the row.
              onFocusCapture={() => !focusedByPointer() && show(index)}
            >
              {render(item, index)}
            </div>
          );
        })}
      </div>
    </div>
  );
}
