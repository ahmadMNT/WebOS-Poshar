import { describe, expect, it } from 'vitest';
import { buildM3uLibrary, parseM3u, parseM3uInChunks } from '../src/sources/m3u';

const PLAYLIST = [
  '﻿#EXTM3U',
  '#EXTINF:-1 tvg-id="a" tvg-logo="http://x/a.png" group-title="News, World",Channel One, HD',
  'http://x/live/1.ts',
  '#EXTINF:-1,No group',
  '#EXTGRP:Sports',
  '#EXTVLCOPT:network-caching=1000',
  'http://x/live/2',
  '#EXTINF:-1 group-title="Films",A Movie',
  'http://x/movie/u/p/3.mp4',
  '#EXTINF:-1 group-title="Shows",My Show S01 E02',
  'http://x/series/u/p/5.mkv',
  '#EXTINF:-1 group-title="Shows",My Show S01E01',
  'http://x/series/u/p/4.mkv',
  '#EXTINF:-1,Broken entry without an address',
  'not a url',
  'http://x/orphan-without-extinf',
].join('\r\n');

describe('parseM3u', () => {
  it('reads names, logos and groups, even with commas inside quotes', () => {
    const entries = parseM3u(PLAYLIST);
    expect(entries).toHaveLength(5);
    expect(entries[0]).toEqual({
      name: 'Channel One, HD',
      logo: 'http://x/a.png',
      group: 'News, World',
      url: 'http://x/live/1.ts',
    });
    expect(entries[1].group).toBe('Sports');
  });

  it('gives the same result when parsing in chunks', async () => {
    expect(await parseM3uInChunks(PLAYLIST, 3)).toEqual(parseM3u(PLAYLIST));
  });

  it('returns nothing for a page that is not a playlist', () => {
    expect(parseM3u('<html><body>Not found</body></html>')).toEqual([]);
  });
});

describe('buildM3uLibrary', () => {
  const library = buildM3uLibrary(parseM3u(PLAYLIST));

  it('splits channels, movies and series', () => {
    expect(library.live.items.map((i) => i.name)).toEqual(['Channel One, HD', 'No group']);
    expect(library.movie.items.map((i) => i.name)).toEqual(['A Movie']);
    expect(library.series.items.map((i) => i.name)).toEqual(['My Show']);
    expect(library.live.categories.map((c) => c.name)).toEqual(['News, World', 'Sports']);
  });

  it('puts episodes in order', () => {
    const episodes = library.episodes.get(library.series.items[0].id)!;
    expect(episodes.map((e) => e.number)).toEqual([1, 2]);
  });
});
