import type { Catalog, Category, Episode, Item, Kind } from '../types';

export interface M3uEntry {
  name: string;
  url: string;
  logo?: string;
  group?: string;
}

const ATTRIBUTE = /([\w-]+)="([^"]*)"/g;

/** The name starts after the first comma that is not inside a quoted attribute. */
function splitExtinf(line: string): { attributes: string; name: string } {
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') quoted = !quoted;
    else if (c === ',' && !quoted) return { attributes: line.slice(0, i), name: line.slice(i + 1).trim() };
  }
  return { attributes: line, name: '' };
}

function createLineReader(out: M3uEntry[]) {
  let pending: Omit<M3uEntry, 'url'> | null = null;
  return (raw: string) => {
    const line = raw.replace(/^﻿/, '').trim();
    if (!line) return;
    if (line.startsWith('#EXTINF')) {
      const { attributes, name } = splitExtinf(line);
      const found: Record<string, string> = {};
      let match: RegExpExecArray | null;
      ATTRIBUTE.lastIndex = 0;
      while ((match = ATTRIBUTE.exec(attributes))) found[match[1].toLowerCase()] = match[2].trim();
      pending = {
        name: name || found['tvg-name'] || 'Unnamed',
        logo: found['tvg-logo'] || undefined,
        group: found['group-title'] || undefined,
      };
    } else if (line.startsWith('#EXTGRP:')) {
      if (pending && !pending.group) pending.group = line.slice(8).trim() || undefined;
    } else if (!line.startsWith('#')) {
      if (pending && /^[a-z][a-z0-9+.-]*:\/\//i.test(line)) out.push({ ...pending, url: line });
      pending = null;
    }
  };
}

export function parseM3u(text: string): M3uEntry[] {
  const entries: M3uEntry[] = [];
  const read = createLineReader(entries);
  for (const line of text.split(/\r?\n/)) read(line);
  return entries;
}

/** Same as parseM3u but yields to the screen now and then, so big playlists don't freeze the TV. */
export async function parseM3uInChunks(text: string, chunk = 4000): Promise<M3uEntry[]> {
  const entries: M3uEntry[] = [];
  const read = createLineReader(entries);
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    read(lines[i]);
    if (i % chunk === chunk - 1) await new Promise((resolve) => setTimeout(resolve, 0));
  }
  return entries;
}

const VIDEO_FILE = /\.(mp4|mkv|avi|mov|m4v|wmv|flv|webm)(\?|$)/i;
const EPISODE = /^(.*?)[\s._-]*\bS(\d{1,2})[\s._-]*E(\d{1,3})\b/i;

export interface M3uLibrary {
  live: Catalog;
  movie: Catalog;
  series: Catalog;
  episodes: Map<string, Episode[]>;
}

/** Splits playlist entries into live channels, movies and series. */
export function buildM3uLibrary(entries: M3uEntry[]): M3uLibrary {
  const lists: Record<Kind, Item[]> = { live: [], movie: [], series: [] };
  const groups: Record<Kind, Map<string, Category>> = { live: new Map(), movie: new Map(), series: new Map() };
  const episodes = new Map<string, Episode[]>();

  const categoryFor = (kind: Kind, group = 'Other') => {
    if (!groups[kind].has(group)) groups[kind].set(group, { id: group, name: group });
    return group;
  };

  for (const entry of entries) {
    const isVideo = VIDEO_FILE.test(entry.url) || /\/(movie|series)\//i.test(entry.url);
    const episode = isVideo ? EPISODE.exec(entry.name) : null;

    if (episode && episode[1].trim()) {
      const show = episode[1].trim();
      const id = `show:${show.toLowerCase()}`;
      if (!episodes.has(id)) {
        episodes.set(id, []);
        lists.series.push({ id, kind: 'series', name: show, image: entry.logo, categoryId: categoryFor('series', entry.group) });
      }
      episodes.get(id)!.push({
        id: entry.url,
        title: entry.name,
        season: Number(episode[2]),
        number: Number(episode[3]),
        url: entry.url,
        image: entry.logo,
      });
    } else {
      const kind: Kind = isVideo ? 'movie' : 'live';
      lists[kind].push({
        id: entry.url,
        kind,
        name: entry.name,
        image: entry.logo,
        url: entry.url,
        number: kind === 'live' ? lists.live.length + 1 : undefined,
        categoryId: categoryFor(kind, entry.group),
      });
    }
  }

  episodes.forEach((list) => list.sort((a, b) => a.season - b.season || a.number - b.number));
  const catalog = (kind: Kind): Catalog => ({ categories: Array.from(groups[kind].values()), items: lists[kind] });
  return { live: catalog('live'), movie: catalog('movie'), series: catalog('series'), episodes };
}
