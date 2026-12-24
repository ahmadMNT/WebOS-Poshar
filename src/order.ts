/** The orders Movies and Series can be put in. Without one they stay as the provider sent them. */
import { normalize } from './search';
import type { Item } from './types';

export type Order = 'az' | 'za' | 'oldest' | 'newest';
export const ORDERS: Order[] = ['az', 'za', 'oldest', 'newest'];

const ACCENTED = 'àáâãäåçèéêëìíîïñòóôõöùúûüýÿ';
const PLAIN = 'aaaaaaceeeeiiiinooooouuuuyy';

/**
 * What a name is compared by. Comparing plain text is many times faster than asking the TV
 * for its language's rules, which matters with 50,000 movies.
 */
function nameKey(name: string): string {
  return normalize(name)
    .replace(/[à-ÿ]/g, (c) => PLAIN[ACCENTED.indexOf(c)] ?? c)
    .replace(/^[^\p{L}\p{N}]+/u, '') // "[4K] Name" goes under 4, not before everything else
    .replace(/\d+/g, (digits) => digits.padStart(6, '0')); // Rocky 2 before Rocky 10
}

/** Playlists that say when a title was added. M3U ones don't. */
export const hasDates = (items: Item[]) => items.some((i) => !!i.added);

export function inOrder(items: Item[], order: Order | undefined): Item[] {
  if (!order) return items;
  const byName = order === 'az' || order === 'za';
  const direction = order === 'az' || order === 'oldest' ? 1 : -1;
  const compare = <T>(a: T, b: T) => (a < b ? -direction : a > b ? direction : 0);
  return items
    .map((item, index) => ({ item, index, name: byName ? nameKey(item.name) : '', added: item.added ?? 0 }))
    .sort((a, b) => {
      // The index settles the rest: sorting on older TVs doesn't keep equal titles in place.
      if (byName) return compare(a.name, b.name) || a.index - b.index;
      // Titles without a date come last either way.
      if (!a.added || !b.added) return Number(!a.added) - Number(!b.added) || a.index - b.index;
      // Added in the same second: providers hand out numbers in order.
      return compare(a.added, b.added) || compare(Number(a.item.id), Number(b.item.id)) || a.index - b.index;
    })
    .map((entry) => entry.item);
}
