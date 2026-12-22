import { t } from '../i18n';
import type { Catalog, Details, Episode, Item, Kind, Program } from '../types';

export interface XtreamAccount {
  server: string;
  username: string;
  password: string;
}

export type GetJson = (url: string) => Promise<unknown>;

/** Accepts what people actually type: no scheme, trailing slash, or a pasted player_api/get.php link. */
export function normalizeServer(input: string): string {
  let server = input.trim();
  if (!/^https?:\/\//i.test(server)) server = `http://${server}`;
  server = server.replace(/\/(player_api|get)\.php.*$/i, '');
  return server.replace(/\/+$/, '');
}

export function apiUrl(account: XtreamAccount, action?: string, extra: Record<string, string> = {}): string {
  const params: Record<string, string> = { username: account.username, password: account.password, ...extra };
  if (action) params.action = action;
  const query = Object.keys(params)
    .map((key) => `${key}=${encodeURIComponent(params[key])}`)
    .join('&');
  return `${account.server}/player_api.php?${query}`;
}

export function streamUrl(account: XtreamAccount, type: 'live' | 'movie' | 'series', id: string, ext: string): string {
  const user = encodeURIComponent(account.username);
  const pass = encodeURIComponent(account.password);
  return `${account.server}/${type}/${user}/${pass}/${id}.${ext}`;
}

type Raw = Record<string, any>;

const list = (value: unknown): Raw[] => (Array.isArray(value) ? (value as Raw[]).filter((v) => v && typeof v === 'object') : []);
const object = (value: unknown): Raw => (value && typeof value === 'object' && !Array.isArray(value) ? (value as Raw) : {});
const text = (value: unknown): string | undefined => {
  if (value === null || value === undefined) return undefined;
  const result = String(value).trim();
  return result && result !== '0' ? result : undefined;
};
const year = (value: unknown) => text(value)?.match(/(19|20)\d\d/)?.[0];
const firstImage = (value: unknown) => text(Array.isArray(value) ? value[0] : value);

export async function signIn(account: XtreamAccount, getJson: GetJson): Promise<{ expires?: Date }> {
  const data = object(await getJson(apiUrl(account)));
  const user = object(data.user_info);
  if (Number(user.auth) !== 1) throw new Error(t('errorRejected'));
  const status = text(user.status);
  if (status && status.toLowerCase() !== 'active') throw new Error(t('errorAccount', { status: status.toLowerCase() }));
  const expires = Number(user.exp_date);
  return { expires: expires ? new Date(expires * 1000) : undefined };
}

const ACTIONS: Record<Kind, { categories: string; items: string }> = {
  live: { categories: 'get_live_categories', items: 'get_live_streams' },
  movie: { categories: 'get_vod_categories', items: 'get_vod_streams' },
  series: { categories: 'get_series_categories', items: 'get_series' },
};

export function toItem(account: XtreamAccount, kind: Kind, raw: Raw): Item | null {
  const id = String((kind === 'series' ? raw.series_id : raw.stream_id) ?? '');
  if (!id) return null;
  const item: Item = {
    id,
    kind,
    name: text(raw.name) ?? 'Unnamed',
    categoryId: String(raw.category_id ?? ''),
    image: text(kind === 'series' ? raw.cover : raw.stream_icon),
    rating: text(raw.rating),
    added: Number(raw.added ?? raw.last_modified) || undefined,
  };
  if (kind === 'live') {
    item.number = Number(raw.num) || undefined;
    item.url = streamUrl(account, 'live', id, 'm3u8');
    item.altUrl = streamUrl(account, 'live', id, 'ts');
  } else if (kind === 'movie') {
    item.url = streamUrl(account, 'movie', id, text(raw.container_extension) ?? 'mp4');
    item.year = year(raw.year ?? raw.releasedate);
  } else {
    item.plot = text(raw.plot);
    item.genre = text(raw.genre);
    item.year = year(raw.releaseDate ?? raw.release_date);
    item.backdrop = firstImage(raw.backdrop_path);
  }
  return item;
}

export async function loadCatalog(account: XtreamAccount, kind: Kind, getJson: GetJson): Promise<Catalog> {
  const [categories, items] = await Promise.all([
    getJson(apiUrl(account, ACTIONS[kind].categories)),
    getJson(apiUrl(account, ACTIONS[kind].items)),
  ]);
  return {
    categories: list(categories).map((c) => ({ id: String(c.category_id), name: text(c.category_name) ?? 'Other' })),
    items: list(items)
      .map((raw) => toItem(account, kind, raw))
      .filter((item): item is Item => item !== null),
  };
}

export function toEpisodes(account: XtreamAccount, raw: unknown): Episode[] {
  // Most servers send { "1": [...], "2": [...] }, some send a plain array of arrays.
  const seasons = Object.values(raw && typeof raw === 'object' ? (raw as Raw) : {});
  const episodes: Episode[] = [];
  for (const season of seasons) {
    for (const e of list(season)) {
      const id = String(e.id ?? '');
      if (!id) continue;
      const number = Number(e.episode_num) || episodes.length + 1;
      episodes.push({
        id,
        title: text(e.title) ?? `Episode ${number}`,
        season: Number(e.season) || 1,
        number,
        url: streamUrl(account, 'series', id, text(e.container_extension) ?? 'mp4'),
        image: text(object(e.info).movie_image),
      });
    }
  }
  return episodes.sort((a, b) => a.season - b.season || a.number - b.number);
}

export async function loadDetails(account: XtreamAccount, item: Item, getJson: GetJson): Promise<Details> {
  if (item.kind === 'live') return {};
  const series = item.kind === 'series';
  const data = object(
    await getJson(
      apiUrl(account, series ? 'get_series_info' : 'get_vod_info', { [series ? 'series_id' : 'vod_id']: item.id }),
    ),
  );
  const info = object(data.info);
  return {
    plot: text(info.plot ?? info.description),
    genre: text(info.genre),
    year: year(info.releasedate ?? info.releaseDate ?? info.release_date),
    rating: text(info.rating),
    duration: text(info.duration),
    backdrop: firstImage(info.backdrop_path),
    image: text(info.movie_image ?? info.cover),
    episodes: series ? toEpisodes(account, data.episodes) : undefined,
  };
}

/** Guide titles arrive as base64 of UTF-8; a few servers send plain text. */
function decoded(value: unknown): string {
  const raw = text(value) ?? '';
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(raw), (c) => c.charCodeAt(0))).trim();
  } catch {
    return raw;
  }
}

/** What is on a channel now and next. Empty when the provider has no guide for it. */
export async function loadGuide(account: XtreamAccount, item: Item, getJson: GetJson): Promise<Program[]> {
  const data = object(await getJson(apiUrl(account, 'get_short_epg', { stream_id: item.id, limit: '6' })));
  return list(data.epg_listings)
    .map((e) => ({ title: decoded(e.title), start: Number(e.start_timestamp), end: Number(e.stop_timestamp) }))
    .filter((p) => p.title && p.start > 0 && p.end > p.start)
    .sort((a, b) => a.start - b.start);
}
