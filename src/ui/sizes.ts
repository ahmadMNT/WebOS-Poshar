/** The title and item sizes chosen in Settings, turned into cards that exactly fill the screen. */
import type { TextSize } from '../player/subtitleStyle';

const TITLE_SCALE: Record<TextSize, number> = { small: 0.85, normal: 1, large: 1.25, huge: 1.5 };
/** For what sits inside a card, like a channel's logo. */
const ITEM_SCALE: Record<TextSize, number> = { small: 0.8, normal: 1, large: 1.4, huge: 1.7 };
/** For the top menu. Any bigger and it would run into the page below it. */
const TAB_SCALE: Record<TextSize, number> = { small: 0.85, normal: 1, large: 1.2, huge: 1.4 };

export interface Cells {
  columns: number;
  rows: number;
  cellWidth: number;
  cellHeight: number;
  gapX: number;
  gapY: number;
}

/** Cards that share out a space of this size. */
function fill(width: number, height: number, gapX: number, gapY: number, columns: number, rows: number): Cells {
  return {
    columns, rows, gapX, gapY,
    cellWidth: Math.floor((width - (columns - 1) * gapX) / columns),
    cellHeight: Math.floor((height + gapY) / rows) - gapY,
  };
}

type Shape = Record<TextSize, [columns: number, rows: number]>;
const POSTERS: Shape = { small: [6, 4], normal: [5, 3], large: [4, 2], huge: [3, 2] };
const CHANNELS: Shape = { small: [5, 4], normal: [4, 3], large: [3, 2], huge: [2, 2] };
const RESULTS: Shape = { small: [7, 4], normal: [6, 3], large: [5, 2], huge: [4, 2] };
const FAVORITES: Shape = { small: [9, 3], normal: [7, 2], large: [6, 2], huge: [5, 2] };
const ROWS: Record<TextSize, number> = { small: 10, normal: 8, large: 7, huge: 6 };
const HOME: Record<TextSize, number> = { small: 7, normal: 6, large: 5, huge: 4 };

export const posterCells = (size: TextSize) => fill(1328, 804, 22, 18, ...POSTERS[size]);
export const channelCells = (size: TextSize) => fill(1304, 784, 24, 20, ...CHANNELS[size]);
export const resultCells = (size: TextSize) => fill(1228, 822, 20, 18, ...RESULTS[size]);
export const favoriteCells = (size: TextSize) => fill(1684, 656, 24, 24, ...FAVORITES[size]);
/** Live TV as a list: one channel under another. */
export const channelRows = (size: TextSize) => fill(560, 816, 0, 8, 1, ROWS[size]);

/** Home's cards keep their shape. `visible` is how many fit side by side. */
export function homeCards(size: TextSize) {
  const visible = HOME[size];
  const gap = 26;
  const cellWidth = Math.floor((1750 - (visible - 1) * gap) / visible);
  return { visible, gap, cellWidth, cellHeight: Math.round((cellWidth * 164) / 270) };
}

export function applySizes(titleSize: TextSize, itemSize: TextSize, tabSize: TextSize) {
  const { style } = document.documentElement;
  style.setProperty('--title-scale', String(TITLE_SCALE[titleSize]));
  style.setProperty('--item-scale', String(ITEM_SCALE[itemSize]));
  style.setProperty('--tab-scale', String(TAB_SCALE[tabSize]));
}
