import { expect, it } from 'vitest';
import playlist from '../store-listing/test-playlist.m3u?raw';
import { buildM3uLibrary, parseM3u } from '../src/sources/m3u';

it("gives LG's reviewers something in every section", () => {
  const library = buildM3uLibrary(parseM3u(playlist));
  expect(library.live.items).toHaveLength(3);
  expect(library.movie.items).toHaveLength(3);
  expect(library.series.items.map((i) => i.name)).toEqual(['Open Shorts']);
  expect(library.episodes.get(library.series.items[0].id)).toHaveLength(3);
});
