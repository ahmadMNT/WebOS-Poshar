/** The title and item sizes chosen in Settings, turned into cards that exactly fill the screen. */
import type { TextSize } from '../player/subtitleStyle';
import type { AppData } from '../store/data';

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

/** How cards look: tall like a poster or wide like a frame, and how much room their title takes below the picture. */
export interface CardLook {
  shape: AppData['cardShape'];
  label: number;
}

type LookSettings = Pick<AppData, 'cardShape' | 'titlePlace' | 'titleSize'>;

/** Two lines of a title. `.card-name` in styles.css has the same letter size and line height. */
const labelHeight = (titleSize: TextSize) => Math.ceil(2 * 22 * TITLE_SCALE[titleSize] * 1.25) + 12;

export const cardLook = (data: LookSettings): CardLook => ({
  shape: data.cardShape,
  label: data.titlePlace === 'under' ? labelHeight(data.titleSize) : 0,
});

const RATIO: Record<CardLook['shape'], number> = { tall: 2 / 3, wide: 270 / 164 };

/** Cards that keep their shape. Rows that don't fit whole are left to peek in at the bottom. */
function shaped(width: number, height: number, gapX: number, gapY: number, columns: number, look: CardLook): Cells {
  const cellWidth = Math.floor((width - (columns - 1) * gapX) / columns);
  const wanted = Math.round(cellWidth / RATIO[look.shape]) + look.label;
  // A row that misses by a hair gets squeezed in.
  const rows = Math.max(1, Math.floor((height + gapY) / (wanted + gapY) + 0.12));
  return { columns, rows, gapX, gapY, cellWidth, cellHeight: Math.min(wanted, Math.floor((height + gapY) / rows) - gapY) };
}

type Columns = Record<CardLook['shape'], Record<TextSize, number>>;
const POSTERS: Columns = {
  tall: { small: 8, normal: 6, large: 5, huge: 4 },
  wide: { small: 5, normal: 4, large: 3, huge: 2 },
};
const RESULTS: Columns = {
  tall: { small: 7, normal: 6, large: 5, huge: 4 },
  wide: { small: 5, normal: 4, large: 3, huge: 2 },
};
const FAVORITES: Columns = {
  tall: { small: 9, normal: 7, large: 6, huge: 5 },
  wide: { small: 6, normal: 5, large: 4, huge: 3 },
};
const HOME: Columns = {
  tall: { small: 10, normal: 8, large: 7, huge: 6 },
  wide: { small: 7, normal: 6, large: 5, huge: 4 },
};
const CHANNELS: Record<TextSize, [columns: number, rows: number]> = { small: [5, 4], normal: [4, 3], large: [3, 2], huge: [2, 2] };
const ROWS: Record<TextSize, number> = { small: 10, normal: 8, large: 7, huge: 6 };

export const posterCells = (size: TextSize, look: CardLook) => shaped(1328, 804, 22, 18, POSTERS[look.shape][size], look);
export const resultCells = (size: TextSize, look: CardLook) => shaped(1228, 822, 20, 18, RESULTS[look.shape][size], look);
export const favoriteCells = (size: TextSize, look: CardLook) => shaped(1684, 740, 24, 24, FAVORITES[look.shape][size], look);
export const channelCells = (size: TextSize) => fill(1304, 784, 24, 20, ...CHANNELS[size]);

/** Live TV as a list: one channel under another, each with room for two lines of name and the program below. */
export function channelRows(size: TextSize, titleSize: TextSize) {
  const needed = 2 * 24 * TITLE_SCALE[titleSize] * 1.2 + 34;
  return fill(560, 816, 0, 8, 1, Math.min(ROWS[size], Math.floor(824 / (needed + 8))));
}

/** Home's row of cards. `visible` is how many fit side by side, `room` the height left under the title on top. */
export function homeCards(size: TextSize, look: CardLook, room = 490) {
  const visible = HOME[look.shape][size];
  const gap = 26;
  const cellWidth = Math.floor((1750 - (visible - 1) * gap) / visible);
  return { visible, gap, cellWidth, cellHeight: Math.min(room, Math.round(cellWidth / RATIO[look.shape]) + look.label) };
}

export function applySizes(data: LookSettings & Pick<AppData, 'itemSize' | 'tabSize'>) {
  const { style, classList } = document.documentElement;
  style.setProperty('--title-scale', String(TITLE_SCALE[data.titleSize]));
  style.setProperty('--item-scale', String(ITEM_SCALE[data.itemSize]));
  style.setProperty('--tab-scale', String(TAB_SCALE[data.tabSize]));
  style.setProperty('--label-height', `${labelHeight(data.titleSize)}px`);
  classList.toggle('titles-under', data.titlePlace === 'under');
}
