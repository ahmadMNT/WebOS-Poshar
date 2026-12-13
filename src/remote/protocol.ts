/**
 * What a phone can ask the TV over the home Wi-Fi. Each request is one JSON message and gets one
 * JSON answer. Nothing here touches the screen: `RemoteTv` (tv.ts) does that.
 */
import type { Key } from '../platform/keys';
import type { Kind, Source } from '../types';

export const REMOTE_KEYS = ['up', 'down', 'left', 'right', 'ok', 'back', 'playpause', 'channelUp', 'channelDown'] as const;
export const REMOTE_SECTIONS = ['home', 'movies', 'series', 'live', 'favorites'] as const;
export type RemoteSection = (typeof REMOTE_SECTIONS)[number];
export type VolumeChange = 'up' | 'down' | 'mute';
export type PointerAction = 'move' | 'click' | 'hold' | 'scroll';

export interface RemoteTitle {
  id: string;
  kind: Kind;
  name: string;
  /** The category it is in. */
  group: string;
}

export interface RemoteTrack {
  id: number;
  label: string;
  selected: boolean;
}

export interface RemoteState {
  /** What the TV is, to show on the phone. */
  name: string;
  playing: {
    title: string;
    subtitle: string;
    live: boolean;
    paused: boolean;
    audio: RemoteTrack[];
    subtitles: RemoteTrack[];
  } | null;
}

export interface NewPlaylist {
  type: Source['type'];
  name: string;
  /** Playlist link, or the server for an Xtream login. */
  address: string;
  username: string;
  password: string;
}

export interface RemoteTv {
  state(): RemoteState;
  press(key: Key): void;
  section(section: RemoteSection): void;
  volume(change: VolumeChange): void;
  pointer(action: PointerAction, dx: number, dy: number): void;
  /** `id` null turns subtitles off. */
  track(type: 'audio' | 'subtitles', id: number | null): void;
  channels(): Promise<{ recent: RemoteTitle[]; favorites: RemoteTitle[] }>;
  search(query: string): Promise<RemoteTitle[]>;
  play(id: string, kind: Kind): Promise<void>;
  /** The password is never sent back: the phone leaves it empty to keep it. */
  playlists(): { id: string; name: string; type: Source['type']; active: boolean; address: string; username: string }[];
  addPlaylist(playlist: NewPlaylist): Promise<void>;
  /** Changes a saved playlist. An empty password keeps the one it has. */
  updatePlaylist(id: string, playlist: NewPlaylist): Promise<void>;
  removePlaylist(id: string): void;
}

export interface Pairing {
  /** Long secret inside the QR code. Every request has to carry it. */
  token: string;
  /** Short number for people who type instead of scanning. It only trades for the token. */
  code: string;
}

const MAX_GUESSES = 5;
const LOCKED_FOR = 60000;

const oneOf = <T extends string>(list: readonly T[], value: unknown): T => {
  if (list.indexOf(value as T) < 0) throw new Error('bad request');
  return value as T;
};
const number = (value: unknown) => (typeof value === 'number' && isFinite(value) ? value : 0);
const words = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

const newPlaylist = (p: any): NewPlaylist => ({
  type: oneOf(['m3u', 'xtream'] as const, p.type),
  name: words(p.name),
  address: words(p.address),
  username: words(p.username),
  password: words(p.password),
});

async function run(tv: RemoteTv, method: string, p: any): Promise<unknown> {
  switch (method) {
    case 'state': return tv.state();
    case 'key': return tv.press(oneOf(REMOTE_KEYS, p.key));
    case 'section': return tv.section(oneOf(REMOTE_SECTIONS, p.section));
    case 'volume': return tv.volume(oneOf(['up', 'down', 'mute'] as const, p.change));
    case 'pointer':
      return tv.pointer(oneOf(['move', 'click', 'hold', 'scroll'] as const, p.action), number(p.dx), number(p.dy));
    case 'track': return tv.track(oneOf(['audio', 'subtitles'] as const, p.type), typeof p.id === 'number' ? p.id : null);
    case 'channels': return tv.channels();
    case 'search': return words(p.query) ? tv.search(words(p.query)) : [];
    case 'play': return tv.play(String(p.id), oneOf(['live', 'movie', 'series'] as const, p.kind));
    case 'playlists': return tv.playlists();
    case 'addPlaylist': return tv.addPlaylist(newPlaylist(p));
    case 'updatePlaylist': return tv.updatePlaylist(String(p.id), newPlaylist(p));
    case 'removePlaylist': return tv.removePlaylist(String(p.id));
    default: throw new Error('bad request');
  }
}

/** Returns the function that answers each message from a phone. */
export function createRemote(tv: RemoteTv, pairing: () => Pairing, newCode: () => void, now = () => Date.now()) {
  let guesses = 0;
  let lockedUntil = 0;
  const ok = (result: unknown) => JSON.stringify({ ok: true, result: result === undefined ? null : result });
  const no = (error: string) => JSON.stringify({ ok: false, error });

  return async function answer(body: string): Promise<string> {
    let request: any;
    try {
      request = JSON.parse(body);
    } catch {
      return no('bad request');
    }
    if (!request || typeof request !== 'object') return no('bad request');
    const params = request.params || {};

    if (request.method === 'pair') {
      if (now() < lockedUntil) return no('wait');
      if (String(params.code) !== pairing().code) {
        // Someone guessing gets a few tries, then a pause and a different code.
        if (++guesses >= MAX_GUESSES) {
          guesses = 0;
          lockedUntil = now() + LOCKED_FOR;
          newCode();
        }
        return no('code');
      }
      guesses = 0;
      return ok({ token: pairing().token, name: tv.state().name });
    }

    if (!request.token || request.token !== pairing().token) return no('unauthorized');
    try {
      return ok(await run(tv, String(request.method), params));
    } catch (error) {
      return no(error instanceof Error ? error.message : 'failed');
    }
  };
}
