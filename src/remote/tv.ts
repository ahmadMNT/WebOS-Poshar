/** Carries out what the phone asks for, using the app's own screens and saved data. */
import { t } from '../i18n';
import { closeYoutube, youtubeIsOpen, youtubeKey } from '../platform/device';
import type { Key } from '../platform/keys';
import { openItem, type Route, type Router } from '../router';
import { searchItems } from '../search';
import { createSource, forgetLibrary, testSource } from '../sources/library';
import { seriesResume } from '../store/data';
import { activeSource, addLatest, addSource, getData, removeSource, sourceData, updateSource } from '../store/store';
import type { Item, Kind } from '../types';
import { activeLibrary } from '../ui/common';
import type { TvLink } from './link';
import { nowPlaying } from './nowPlaying';
import { clickPointer, holdPointer, movePointer, scrollPointer } from './pointer';
import type { RemoteSection, RemoteTitle, RemoteTv } from './protocol';

const KEY_CODES: Partial<Record<Key, number>> = {
  up: 38, down: 40, left: 37, right: 39, ok: 13, back: 461, playpause: 179, channelUp: 427, channelDown: 428,
};

const SECTION_ROUTES: Record<RemoteSection, Route> = {
  home: { name: 'home' },
  movies: { name: 'browse', kind: 'movie' },
  series: { name: 'browse', kind: 'series' },
  live: { name: 'browse', kind: 'live' },
  favorites: { name: 'favorites' },
};

const KINDS: Kind[] = ['live', 'movie', 'series'];
const LIST_LIMIT = 10;
const SEARCH_LIMIT = 40;

/** Items with the names of their categories, as the phone shows them. */
async function described(items: Item[]): Promise<RemoteTitle[]> {
  const names = new Map<string, string>();
  for (const kind of KINDS.filter((k) => items.some((i) => i.kind === k))) {
    try {
      (await activeLibrary().catalog(kind)).categories.forEach((c) => names.set(`${kind}:${c.id}`, c.name));
    } catch {
      // Without the category names the titles can still be played.
    }
  }
  return items.map((i) => ({ id: i.id, kind: i.kind, name: i.name, group: names.get(`${i.kind}:${i.categoryId}`) ?? '' }));
}

export function remoteTv(router: Router, link: TvLink): RemoteTv {
  const needPlaylist = () => {
    if (!activeSource()) throw new Error(t('welcomeText'));
  };

  return {
    state: () => {
      const on = nowPlaying();
      return {
        name: link.name,
        playing: on && {
          title: on.title,
          subtitle: on.subtitle,
          live: on.live,
          paused: on.paused,
          audio: (on.tracks?.audio ?? []).map((a) => ({ id: a.id, label: a.name, selected: a.active })),
          subtitles: (on.tracks?.subtitles ?? []).map((s) => ({ id: s.id, label: s.name, selected: s.active })),
        },
      };
    },
    // The same events the TV's own remote sends.
    press: (key) => {
      const keyCode = KEY_CODES[key];
      if (youtubeIsOpen()) return keyCode && youtubeKey(keyCode);
      window.dispatchEvent(new KeyboardEvent('keydown', { keyCode } as KeyboardEventInit));
      window.dispatchEvent(new KeyboardEvent('keyup', { keyCode } as KeyboardEventInit));
    },
    section: (section) => {
      needPlaylist();
      closeYoutube();
      router.tab(SECTION_ROUTES[section]);
    },
    volume: (change) => link.volume(change),
    pointer: (action, dx, dy) => {
      // The pointer belongs to the page underneath.
      if (youtubeIsOpen()) return;
      if (action === 'move') movePointer(dx, dy);
      else if (action === 'click') clickPointer();
      else if (action === 'hold') holdPointer();
      else scrollPointer(dy);
    },
    track: (type, id) => {
      const tracks = nowPlaying()?.tracks;
      if (type === 'subtitles') tracks?.setSubtitle(id);
      else if (id !== null) tracks?.setAudio(id);
    },
    channels: async () => {
      needPlaylist();
      const saved = sourceData();
      return {
        recent: await described(saved.latest.live.slice(0, LIST_LIMIT)),
        favorites: await described(saved.favorites.filter((f) => f.kind === 'live')),
      };
    },
    search: async (query) => {
      needPlaylist();
      const catalogs = await Promise.all(KINDS.map((kind) => activeLibrary().catalog(kind).catch(() => undefined)));
      const items = catalogs.reduce<Item[]>((all, catalog) => all.concat(catalog?.items ?? []), []);
      return described(searchItems(items, query, undefined, SEARCH_LIMIT));
    },
    play: async (id, kind) => {
      needPlaylist();
      const library = activeLibrary();
      const catalog = await library.catalog(kind);
      const item = catalog.items.find((i) => i.id === id);
      if (!item) throw new Error(t('streamFailed'));
      closeYoutube();
      if (kind === 'live') {
        router.tab(SECTION_ROUTES.live);
        openItem(router, item, catalog.items);
        return;
      }
      if (kind === 'movie') {
        addLatest(item);
        router.tab(SECTION_ROUTES.home);
        router.push({ name: 'player', item });
        return;
      }
      // A series starts where it was left, or at the first episode.
      const episodes = (await library.details(item)).episodes ?? [];
      const episode = seriesResume(sourceData(), item.id, episodes)?.episode ?? episodes[0];
      router.tab(SECTION_ROUTES.home);
      if (!episode) return openItem(router, item);
      addLatest(item);
      router.push({ name: 'player', item, episode, episodes });
    },
    playlists: () =>
      getData().sources.map((s) => ({
        id: s.id, name: s.name, type: s.type, active: s.id === getData().activeId,
        address: s.type === 'm3u' ? s.url : s.server,
        username: s.type === 'xtream' ? s.username : '',
      })),
    addPlaylist: async (playlist) => {
      if (!playlist.address || (playlist.type === 'xtream' && (!playlist.username || !playlist.password))) {
        throw new Error(t('fillAll'));
      }
      const source = createSource(playlist);
      try {
        await testSource(source);
      } catch (error) {
        forgetLibrary(source.id);
        throw error;
      }
      addSource(source);
      router.restart();
    },
    updatePlaylist: async (id, playlist) => {
      const existing = getData().sources.find((s) => s.id === id);
      if (!existing) throw new Error('bad request');
      // Leaving the password empty keeps the saved one.
      const password = playlist.password || (existing.type === 'xtream' ? existing.password : '');
      if (!playlist.address || (playlist.type === 'xtream' && (!playlist.username || !password))) {
        throw new Error(t('fillAll'));
      }
      // A changed playlist keeps its id, so its favorites, pins and progress stay with it.
      const source = { ...createSource({ ...playlist, password }), id };
      forgetLibrary(id);
      try {
        await testSource(source);
      } catch (error) {
        forgetLibrary(id);
        throw error;
      }
      updateSource(source);
      forgetLibrary(id);
      if (id === getData().activeId) router.restart();
    },
    removePlaylist: (id) => {
      const wasActive = id === getData().activeId;
      forgetLibrary(id);
      removeSource(id);
      if (wasActive) router.restart();
    },
  };
}
