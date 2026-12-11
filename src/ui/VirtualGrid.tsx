import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { isRtl } from '../i18n';
import { focusElement } from '../nav/focus';

interface Props<T> {
  items: T[];
  keyOf: (item: T) => string;
  render: (item: T, index: number) => ComponentChildren;
  columns: number;
  cellWidth: number;
  cellHeight: number;
  gapX?: number;
  gapY?: number;
  /** Rows that count as fully visible. */
  rows: number;
  /** Height of the window; make it taller than `rows` to let the next row peek in. */
  height?: number;
  zone: string;
  /** Scroll to this item and focus it, e.g. after pinning moved it. */
  focusRequest?: { key: string; at: number } | null;
}

/** Only draws the rows near the screen, so a playlist with 20,000 channels stays fast. */
export function VirtualGrid<T>({
  items, keyOf, render, columns, cellWidth, cellHeight, gapX = 24, gapY = 24, rows, height, zone, focusRequest,
}: Props<T>) {
  const [top, setTop] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const wheeled = useRef(0);
  const totalRows = Math.ceil(items.length / columns);
  const first = Math.max(0, Math.min(top, totalRows - 1));
  const rowHeight = cellHeight + gapY;

  const show = (row: number) =>
    setTop((current) => (row < current ? row : row >= current + rows ? row - rows + 1 : current));

  /** The Magic Remote's wheel scrolls a row at a time (LG requires it in every list). */
  const wheel = (event: WheelEvent) => {
    if (!event.deltaY || Date.now() - wheeled.current < 150) return;
    wheeled.current = Date.now();
    const last = Math.max(0, totalRows - rows);
    setTop((current) => Math.max(0, Math.min(current + (event.deltaY > 0 ? 1 : -1), last)));
  };

  useEffect(() => {
    if (!focusRequest) return;
    const index = items.findIndex((item) => keyOf(item) === focusRequest.key);
    if (index < 0) return;
    show(Math.floor(index / columns));
    const timer = setTimeout(() => {
      const cells = Array.from(root.current?.querySelectorAll<HTMLElement>('[data-key]') ?? []);
      focusElement(cells.find((c) => c.dataset.key === focusRequest.key)?.querySelector('.f'));
    }, 30);
    return () => clearTimeout(timer);
  }, [focusRequest?.at]);

  const start = Math.max(0, first - 1) * columns;
  const end = Math.min(items.length, (first + rows + 2) * columns);

  return (
    <div
      ref={root}
      class="vgrid"
      data-zone={zone}
      onWheel={wheel}
      style={{
        width: `${columns * cellWidth + (columns - 1) * gapX + 40}px`,
        height: `${(height ?? rows * rowHeight) + 20}px`,
      }}
    >
      <div class="vgrid-inner" style={{ transform: `translateY(${-first * rowHeight}px)` }}>
        {items.slice(start, end).map((item, offset) => {
          const index = start + offset;
          const row = Math.floor(index / columns);
          return (
            <div
              key={keyOf(item)}
              data-key={keyOf(item)}
              data-off={row < first || row >= first + rows ? '' : undefined}
              class={row < first ? 'cell gone' : 'cell'}
              style={{
                // Arabic reads right to left, so the first column sits on the right.
                [isRtl() ? 'right' : 'left']: `${20 + (index % columns) * (cellWidth + gapX)}px`,
                top: `${10 + row * rowHeight}px`,
                width: `${cellWidth}px`,
                height: `${cellHeight}px`,
              }}
              onFocusCapture={() => show(row)}
            >
              {render(item, index)}
            </div>
          );
        })}
      </div>
    </div>
  );
}
