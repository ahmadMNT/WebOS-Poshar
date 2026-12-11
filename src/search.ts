import type { Item, Kind } from './types';

/**
 * Makes searching forgiving. Arabic names are written in several ways, so hamzas on alef,
 * ta marbuta, alef maqsura, vowel marks and Arabic digits all count as their plain form.
 */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // vowel marks and the stretching stroke
    .replace(/[أإآٱ]/g, 'ا') // alef with hamza or madda → alef
    .replace(/[ىئ]/g, 'ي') // alef maqsura, ya with hamza → ya
    .replace(/ؤ/g, 'و') // waw with hamza → waw
    .replace(/ة/g, 'ه') // ta marbuta → ha
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .trim();
}

export const SEARCH_LIMIT = 120;

/** Items whose name contains the query; everything (up to the limit) when nothing is typed yet. */
export function searchItems(items: Item[], query: string, kind?: Kind, limit = SEARCH_LIMIT): Item[] {
  const wanted = normalize(query);
  const found: Item[] = [];
  for (const item of items) {
    if (kind && item.kind !== kind) continue;
    if (wanted && normalize(item.name).indexOf(wanted) < 0) continue;
    found.push(item);
    if (found.length >= limit) break;
  }
  return found;
}

export const KEYBOARDS = {
  en: 'abcdefghijklmnopqrstuvwxyz0123456789'.split(''),
  ar: 'ا أ إ آ ب ت ة ث ج ح خ د ذ ر ز س ش ص ض ط ظ ع غ ف ق ك ل م ن ه و ؤ ي ى ئ ء 0 1 2 3 4 5 6 7 8 9'.split(' '),
};
