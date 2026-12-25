/** Everything the app remembers, as plain data plus pure functions that change it. */
import type { Language } from '../i18n';
import type { Order } from '../order';
import type { SubtitleStyle, TextSize } from '../player/subtitleStyle';
import type { Category, Episode, Item, Kind, Source } from '../types';
import type { Appearance, ColorId, ThemeId } from '../ui/theme';

export const LATEST_LIMIT = 20;
export const SKIP_CHOICES = [5, 10, 15, 30, 60, 120, 300];

export const FAVORITES = '@favorites';
export const LATEST = '@latest';
export const ALL = '@all';

export interface SourceData {
  favorites: Item[];
  latest: Record<Kind, Item[]>;
  /** Everything opened, newest first, all three sections together. Shown on Home. */
  recent: Item[];
  pinned: Record<Kind, string[]>;
  /** Where each movie or episode was left, in seconds. */
  progress: Record<string, { position: number; duration: number }>;
  /** For each series, the episode watched last. */
  lastEpisode: Record<string, string>;
  /** Titles opened from search, newest first. Shown before anything is typed. */
  searched: Item[];
}

export type HomeRecent = Kind[];

/** Tabs that can be left out of the top menu. */
export const EXTRA_TABS = ['favorites', 'youtube'] as const;
export type ExtraTab = (typeof EXTRA_TABS)[number];

export interface AppData {
  sources: Source[];
  activeId: string | null;
  /** The app's shapes, letters and layout, and the color that tints them. */
  theme: ThemeId;
  color: ColorId;
  appearance: Appearance;
  skipSeconds: number;
  language: Language;
  /** Size of the letters on the search keyboard. */
  keyboardSize: TextSize;
  /** Size of the times beside the progress bar. */
  timeSize: TextSize;
  /** Size of the names on cards and channels. */
  titleSize: TextSize;
  /** Size of the cards themselves: bigger ones mean fewer on screen. */
  itemSize: TextSize;
  /** Tall cards like posters, or wide ones like a picture from the film. */
  cardShape: 'tall' | 'wide';
  /** Whether a card's title lies on its picture or below it. */
  titlePlace: 'on' | 'under';
  /** Size of the tabs in the top menu, text and all. */
  tabSize: TextSize;
  /** How Live TV shows its channels. The list has a preview and the program guide beside it. */
  channelLayout: 'grid' | 'list';
  /** The order picked in Movies and in Series. */
  order: Partial<Record<Kind, Order>>;
  /** The ones of EXTRA_TABS that are in the top menu. */
  extraTabs: ExtraTab[];
  /** Edge of the screen the episode menu opens from. */
  menuSide: 'right' | 'left';
  /** What covers the video behind the episode menu. */
  menuBackground: 'shadow' | 'blur';
  /** A NEW corner on favorite series whose newest episode has not been watched. */
  newBanner: boolean;
  /** The kinds Home's "Recently opened" row holds. */
  homeRecent: HomeRecent;
  subtitleStyle: SubtitleStyle;
  perSource: Record<string, SourceData>;
}

/** A playlist with new details. It keeps its id, so favorites, pins and progress stay with it. */
export function replaceSource(data: AppData, source: Source): AppData {
  return { ...data, sources: data.sources.map((s) => (s.id === source.id ? source : s)) };
}

export const emptySourceData = (): SourceData => ({
  favorites: [],
  latest: { live: [], movie: [], series: [] },
  recent: [],
  pinned: { live: [], movie: [], series: [] },
  progress: {},
  lastEpisode: {},
  searched: [],
});

export const emptyData = (): AppData => ({
  sources: [],
  activeId: null,
  theme: 'classic',
  color: 'gold',
  appearance: 'dark',
  skipSeconds: 10,
  language: 'en',
  keyboardSize: 'large',
  timeSize: 'large',
  titleSize: 'normal',
  itemSize: 'normal',
  cardShape: 'wide',
  titlePlace: 'on',
  tabSize: 'normal',
  channelLayout: 'list',
  order: {},
  extraTabs: ['favorites', 'youtube'],
  menuSide: 'right',
  menuBackground: 'shadow',
  homeRecent: ['series'],
  newBanner: true,
  subtitleStyle: { size: 'normal', color: 'white', position: 'normal', align: 'center' },
  perSource: {},
});

const same = (a: Item, b: Item) => a.kind === b.kind && a.id === b.id;

export const isFavorite = (data: SourceData, item: Item) => data.favorites.some((f) => same(f, item));

export function toggleFavorite(data: SourceData, item: Item): SourceData {
  const favorites = isFavorite(data, item)
    ? data.favorites.filter((f) => !same(f, item))
    : [item, ...data.favorites];
  return { ...data, favorites };
}

const toFront = (list: Item[], item: Item) => [item, ...list.filter((i) => !same(i, item))].slice(0, LATEST_LIMIT);

/**
 * Everything opened, newest first. Data saved by older versions only kept a list per section,
 * so those take turns until something new is opened.
 */
export function recentlyOpened(data: SourceData): Item[] {
  if (data.recent.length) return data.recent;
  const { movie, series, live } = data.latest;
  const mixed: Item[] = [];
  for (let i = 0; i < LATEST_LIMIT; i++) {
    for (const list of [movie, series, live]) if (list[i]) mixed.push(list[i]);
  }
  return mixed.slice(0, LATEST_LIMIT);
}

/** Home's "Recently opened": whatever was opened, of the kinds ticked in Settings (the series, by default). */
export function homeRecent(data: SourceData, show: HomeRecent = ['series']): Item[] {
  return recentlyOpened(data).filter((i) => show.indexOf(i.kind) >= 0);
}

/** The ticked kinds as saved. Before there were checkboxes it was "series" or "all". */
export function recentKinds(saved: unknown): HomeRecent {
  if (saved === 'all') return ['movie', 'series', 'live'];
  if (!Array.isArray(saved)) return ['series'];
  return (['movie', 'series', 'live'] as Kind[]).filter((k) => saved.indexOf(k) >= 0);
}

/** The ticked tabs as saved. Before there were checkboxes only YouTube could be turned off. */
export function extraTabs(saved: { extraTabs?: unknown; youtubeTab?: unknown }): ExtraTab[] {
  const { extraTabs: ticked } = saved;
  if (!Array.isArray(ticked)) return EXTRA_TABS.filter((tab) => tab !== 'youtube' || saved.youtubeTab !== false);
  return EXTRA_TABS.filter((tab) => ticked.indexOf(tab) >= 0);
}

/** Most recently opened first, without duplicates, at most 20 for each section. */
export function addLatest(data: SourceData, item: Item): SourceData {
  return {
    ...data,
    latest: { ...data.latest, [item.kind]: toFront(data.latest[item.kind], item) },
    recent: toFront(recentlyOpened(data), item),
  };
}

export function removeLatest(data: SourceData, item: Item): SourceData {
  const keep = (i: Item) => !same(i, item);
  return {
    ...data,
    latest: { ...data.latest, [item.kind]: data.latest[item.kind].filter(keep) },
    recent: recentlyOpened(data).filter(keep),
  };
}

export const addSearched = (data: SourceData, item: Item): SourceData => ({ ...data, searched: toFront(data.searched, item) });

export function togglePin(data: SourceData, kind: Kind, categoryId: string): SourceData {
  const current = data.pinned[kind];
  const next = current.indexOf(categoryId) >= 0 ? current.filter((id) => id !== categoryId) : [...current, categoryId];
  return { ...data, pinned: { ...data.pinned, [kind]: next } };
}

export interface CategoryEntry extends Category {
  pinned?: boolean;
  /** Built-in lists can't be pinned. */
  builtIn?: boolean;
}

/** Sidebar order: All, Favorites, Latest, pinned categories, then everything else. */
export function sidebarCategories(categories: Category[], pinned: string[]): CategoryEntry[] {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const top: CategoryEntry[] = pinned
    .map((id) => byId.get(id))
    .filter((c): c is Category => !!c)
    .map((c) => ({ ...c, pinned: true }));
  return [
    { id: ALL, name: 'All', builtIn: true },
    { id: FAVORITES, name: 'Favorites', builtIn: true },
    { id: LATEST, name: 'Latest', builtIn: true },
    ...top,
    ...categories.filter((c) => pinned.indexOf(c.id) < 0),
  ];
}

export function itemsInCategory(data: SourceData, kind: Kind, items: Item[], categoryId: string): Item[] {
  if (categoryId === FAVORITES) return data.favorites.filter((i) => i.kind === kind);
  if (categoryId === LATEST) return data.latest[kind];
  if (categoryId === ALL) return items;
  return items.filter((i) => i.categoryId === categoryId);
}

export function isFinished(data: SourceData, id: string): boolean {
  const saved = data.progress[id];
  return !!saved && !!saved.duration && saved.position > saved.duration * 0.95;
}

/** The episode was started at some point, even if only for a moment. */
export function episodeOpened(data: SourceData, seriesId: string, episodeId: string): boolean {
  return data.lastEpisode[seriesId] === episodeId || !!data.progress[episodeId];
}

/** Position to resume from, or 0 when barely started or nearly finished. */
export function resumePosition(data: SourceData, id: string): number {
  const saved = data.progress[id];
  if (!saved || saved.position < 5 || isFinished(data, id)) return 0;
  return saved.position;
}

/**
 * Where to continue a series: the episode watched last, or the one after it if that was finished.
 * Null when nothing has been watched, or the last episode of all is done.
 */
export function seriesResume(data: SourceData, seriesId: string, episodes: Episode[]) {
  let index = episodes.findIndex((e) => e.id === data.lastEpisode[seriesId]);
  if (index < 0) {
    // Watched with an older version, which didn't note the last one: take the furthest along.
    episodes.forEach((e, i) => {
      if (data.progress[e.id]) index = i;
    });
  }
  if (index >= 0 && isFinished(data, episodes[index].id)) index++;
  const episode = index >= 0 ? episodes[index] : undefined;
  return episode ? { episode, position: resumePosition(data, episode.id) } : null;
}
