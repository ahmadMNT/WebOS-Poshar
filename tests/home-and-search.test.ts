import { afterEach, describe, expect, it } from 'vitest';
import { setLanguage, t, episodeTag, episodeTitle } from '../src/i18n';
import { formatStep } from '../src/player/time';
import { KEYBOARDS, normalize, searchItems } from '../src/search';
import { addLatest, emptySourceData, recentlyOpened, toggleFavorite, togglePin } from '../src/store/data';
import { buildHomeRows } from '../src/store/home';
import type { Item, Kind } from '../src/types';

const item = (name: string, kind: Kind, categoryId: string, added = 0): Item => ({ id: name, kind, name, categoryId, added });

describe('home rows', () => {
  const catalogs = {
    movie: {
      categories: [{ id: 'a', name: 'Action' }, { id: 'c', name: 'Comedy' }, { id: 'x', name: 'Empty' }],
      items: [item('old action', 'movie', 'a', 1), item('new action', 'movie', 'a', 9), item('joke', 'movie', 'c', 5)],
    },
    series: { categories: [{ id: 'n', name: 'Anime' }], items: [item('anime show', 'series', 'n', 7)] },
  };

  it('starts with the series opened last, then each category newest first, with no favorites row', () => {
    let saved = toggleFavorite(emptySourceData(), catalogs.movie.items[0]);
    saved = addLatest(saved, catalogs.movie.items[2]);
    saved = addLatest(saved, catalogs.series.items[0]);
    const rows = buildHomeRows(catalogs, saved);
    expect(rows.map((r) => r.id)).toEqual(['recent', 'movie:a', 'series:n', 'movie:c']);
    // The movie stays out of it by default, but is still in the movies' own Latest.
    expect(rows[0].items.map((i) => i.name)).toEqual(['anime show']);
    expect(saved.latest.movie.map((i) => i.name)).toEqual(['joke']);
    // Unless more kinds are ticked in Settings.
    expect(buildHomeRows(catalogs, saved, ['movie', 'series'])[0].items.map((i) => i.name)).toEqual(['anime show', 'joke']);
    expect(buildHomeRows(catalogs, saved, ['movie'])[0].items.map((i) => i.name)).toEqual(['joke']);
    expect(rows[1].items.map((i) => i.name)).toEqual(['new action', 'old action']);
  });

  it('does not put movies or channels in Recently opened', () => {
    const rows = buildHomeRows(catalogs, addLatest(emptySourceData(), catalogs.movie.items[0]));
    expect(rows.map((r) => r.id)).toEqual(['movie:a', 'series:n', 'movie:c']);
  });

  it('shows only categories on a new playlist, pinned ones first, with no mixed latest row', () => {
    const rows = buildHomeRows(catalogs, togglePin(emptySourceData(), 'movie', 'c'));
    expect(rows.map((r) => r.id)).toEqual(['movie:c', 'movie:a', 'series:n']);
  });

  it('keeps the history saved by the previous version', () => {
    const old = emptySourceData();
    old.latest.movie = [catalogs.movie.items[2]];
    old.latest.series = [catalogs.series.items[0]];
    expect(recentlyOpened(old).map((i) => i.name)).toEqual(['joke', 'anime show']);
    expect(addLatest(old, catalogs.movie.items[0]).recent.map((i) => i.name)).toEqual(['old action', 'joke', 'anime show']);
  });

  it('shows channel categories when the playlist has only live TV', () => {
    const live = { categories: [{ id: 's', name: 'Sports' }], items: [item('one', 'live', 's')] };
    expect(buildHomeRows({ live }, emptySourceData()).map((r) => r.id)).toEqual(['live:s']);
  });
});

describe('search', () => {
  const items = [item('Night News', 'live', '1'), item('Night Ferry', 'movie', '1'), item('Night Shift', 'series', '1')];

  it('stays inside the section it was opened from', () => {
    expect(searchItems(items, 'night', 'series').map((i) => i.name)).toEqual(['Night Shift']);
    expect(searchItems(items, 'night', 'movie').map((i) => i.name)).toEqual(['Night Ferry']);
    expect(searchItems(items, 'night', 'live').map((i) => i.name)).toEqual(['Night News']);
    expect(searchItems(items, 'night')).toHaveLength(3);
  });

  it('shows the section before anything is typed', () => {
    expect(searchItems(items, '', 'movie')).toHaveLength(1);
  });

  it('matches Arabic however it is spelled', () => {
    const arabic = [item('أخبار الجزيرة', 'live', '1'), item('مُسَلْسَل ٢', 'series', '1')];
    expect(searchItems(arabic, 'اخبار')).toHaveLength(1);
    expect(searchItems(arabic, 'الجزيره')).toHaveLength(1);
    expect(searchItems(arabic, 'مسلسل 2')).toHaveLength(1);
    expect(normalize('إلى')).toBe('الي');
  });

  it('has every Arabic letter on the keyboard', () => {
    for (const letter of 'ابتثجحخدذرزسشصضطظعغفقكلمنهوي') expect(KEYBOARDS.ar).toContain(letter);
    expect(new Set(KEYBOARDS.ar).size).toBe(KEYBOARDS.ar.length);
  });
});

describe('Arabic interface', () => {
  afterEach(() => setLanguage('en'));

  it('translates and fills in values', () => {
    setLanguage('ar');
    expect(t('movies')).toBe('أفلام');
    expect(t('season', { n: 2 })).toBe('الموسم 2');
    expect(formatStep(120)).toBe('2 دقيقة');
  });

  it('writes season and episode tags in Arabic, and leaves English ones alone', () => {
    expect(episodeTag(2, 2)).toBe('(Season 2) (Episode 2)');
    expect(episodeTitle('Show S02E02 - Pilot')).toBe('Show S02E02 - Pilot');
    setLanguage('ar');
    expect(episodeTag(2, 12)).toBe('(الموسم ٢) (الحلقة ١٢)');
    expect(episodeTitle('Show S02E02 - Pilot')).toBe('Show (الموسم ٢) (الحلقة ٢) - Pilot');
    expect(episodeTitle('s1 e10')).toBe('(الموسم ١) (الحلقة ١٠)');
    expect(episodeTitle('Apollo 13')).toBe('Apollo 13');
  });
});
