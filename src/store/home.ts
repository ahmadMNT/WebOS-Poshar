/** What the Home screen shows: what you opened last, then the newest of each category. */
import type { Catalog, Item, Kind } from '../types';
import { homeRecent, type HomeRecent, type SourceData } from './data';

export const ROW_LIMIT = 20;

export interface HomeRow {
  id: string;
  /** Built-in rows are named by the screen; category rows carry the provider's name. */
  type: 'recent' | 'category';
  name?: string;
  kind?: Kind;
  items: Item[];
}

export type HomeCatalogs = Partial<Record<Kind, Catalog>>;

const newestFirst = (a: Item, b: Item) => (b.added ?? 0) - (a.added ?? 0);

/** One row per category that has something in it, pinned ones flagged so they can lead. */
function categoryRows(kind: Kind, catalog: Catalog | undefined, pinned: string[]) {
  if (!catalog) return [];
  const byCategory = new Map<string, Item[]>();
  for (const item of catalog.items) {
    const list = byCategory.get(item.categoryId);
    if (list) list.push(item);
    else byCategory.set(item.categoryId, [item]);
  }
  return catalog.categories
    .filter((c) => byCategory.has(c.id))
    .map((c) => ({
      pinned: pinned.indexOf(c.id) >= 0,
      row: {
        id: `${kind}:${c.id}`,
        type: 'category' as const,
        name: c.name,
        kind,
        items: byCategory.get(c.id)!.sort(newestFirst).slice(0, ROW_LIMIT),
      } as HomeRow,
    }));
}

export function buildHomeRows(catalogs: HomeCatalogs, saved: SourceData, show: HomeRecent = ['series']): HomeRow[] {
  const movies = catalogs.movie?.items ?? [];
  const series = catalogs.series?.items ?? [];
  const channelsOnly = !movies.length && !series.length;
  const rows: HomeRow[] = [];
  const recent = homeRecent(saved, show);

  if (recent.length) rows.push({ id: 'recent', type: 'recent', items: recent.slice(0, ROW_LIMIT) });

  // Movie and series categories take turns, so series aren't buried under every movie category.
  const first = categoryRows(channelsOnly ? 'live' : 'movie', channelsOnly ? catalogs.live : catalogs.movie,
    saved.pinned[channelsOnly ? 'live' : 'movie']);
  const second = channelsOnly ? [] : categoryRows('series', catalogs.series, saved.pinned.series);
  const mixed: { pinned: boolean; row: HomeRow }[] = [];
  for (let i = 0; i < Math.max(first.length, second.length); i++) {
    if (first[i]) mixed.push(first[i]);
    if (second[i]) mixed.push(second[i]);
  }
  return rows.concat(mixed.filter((c) => c.pinned).map((c) => c.row), mixed.filter((c) => !c.pinned).map((c) => c.row));
}
