export type Direction = 'left' | 'right' | 'up' | 'down';

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Index of the box an arrow press should move to, or -1 when there is nothing that way. */
export function nearest(from: Box, boxes: Box[], direction: Direction): number {
  const horizontal = direction === 'left' || direction === 'right';
  const fx = (from.left + from.right) / 2;
  const fy = (from.top + from.bottom) / 2;
  let best = -1;
  let bestScore = Infinity;

  boxes.forEach((box, index) => {
    const ahead =
      direction === 'right' ? box.left > fx
      : direction === 'left' ? box.right < fx
      : direction === 'down' ? box.top > fy
      : box.bottom < fy;
    if (!ahead) return;

    const gap = Math.max(
      0,
      direction === 'right' ? box.left - from.right
      : direction === 'left' ? from.left - box.right
      : direction === 'down' ? box.top - from.bottom
      : from.top - box.bottom,
    );
    const overlaps = horizontal
      ? Math.min(from.bottom, box.bottom) > Math.max(from.top, box.top)
      : Math.min(from.right, box.right) > Math.max(from.left, box.left);
    const sideways = Math.abs(horizontal ? (box.top + box.bottom) / 2 - fy : (box.left + box.right) / 2 - fx);

    // Left/right stays in the same row. Up/down goes to the next row, even if it sits off to one side.
    const score = (horizontal ? gap + (overlaps ? 0 : 1000) : gap * 8) + sideways * (overlaps ? 0.2 : 1);
    if (score < bestScore) {
      bestScore = score;
      best = index;
    }
  });
  return best;
}
