import { t } from '../i18n';
import { getJson, getText } from '../platform/http';
import type { Catalog, Details, Item, Kind, Program, Source } from '../types';
import { guideKeeper } from './guide';
import { buildM3uLibrary, parseM3uInChunks, type M3uLibrary } from './m3u';
import { loadCatalog, loadDetails, loadGuide, normalizeServer, signIn } from './xtream';

/** One interface over both playlist types. Results are kept in memory until the app closes. */
export interface Library {
  catalog(kind: Kind): Promise<Catalog>;
  details(item: Item): Promise<Details>;
  /** What is on a channel now and next. M3U playlists don't have it. */
  guide(channel: Item): Promise<Program[]>;
}

/** Remembers a successful result; a failed one is forgotten so "Retry" really retries. */
function remember<T>(cache: Map<string, Promise<T>>, key: string, load: () => Promise<T>): Promise<T> {
  let found = cache.get(key);
  if (!found) {
    found = load();
    cache.set(key, found);
    found.catch(() => cache.delete(key));
  }
  return found;
}

function createLibrary(source: Source): Library {
  const details = new Map<string, Promise<Details>>();

  if (source.type === 'm3u') {
    const playlist = new Map<string, Promise<M3uLibrary>>();
    const load = () =>
      remember(playlist, 'all', async () => {
        const entries = await parseM3uInChunks(await getText(source.url));
        if (!entries.length) throw new Error(t('errorNoChannels'));
        return buildM3uLibrary(entries);
      });
    return {
      catalog: async (kind) => (await load())[kind],
      details: async (item) => ({ episodes: (await load()).episodes.get(item.id) }),
      guide: async () => [],
    };
  }

  const catalogs = new Map<string, Promise<Catalog>>();
  return {
    catalog: (kind) => remember(catalogs, kind, () => loadCatalog(source, kind, getJson)),
    details: (item) => remember(details, `${item.kind}:${item.id}`, () => loadDetails(source, item, getJson)),
    guide: guideKeeper((channel) => loadGuide(source, channel, getJson)),
  };
}

const libraries = new Map<string, Library>();

export function libraryFor(source: Source): Library {
  let library = libraries.get(source.id);
  if (!library) {
    library = createLibrary(source);
    libraries.set(source.id, library);
  }
  return library;
}

export function forgetLibrary(sourceId: string) {
  libraries.delete(sourceId);
}

/** Checks a playlist before saving it, so mistakes show up on the form. */
export async function testSource(source: Source): Promise<void> {
  if (source.type === 'xtream') await signIn(source, getJson);
  else await libraryFor(source).catalog('live');
}

/** A new playlist from what was typed, on the TV or on a phone. */
export function createSource(input: { type: Source['type']; name: string; address: string; username: string; password: string }): Source {
  const id = String(Date.now());
  const name = input.name.trim();
  const address = input.address.trim();
  if (input.type === 'm3u') {
    return { id, type: 'm3u', name: name || t('myPlaylist'), url: /^https?:\/\//i.test(address) ? address : `http://${address}` };
  }
  return {
    id, type: 'xtream', name: name || t('myAccount'), server: normalizeServer(address),
    username: input.username.trim(), password: input.password.trim(),
  };
}
