import { describe, expect, it } from 'vitest';
import {
  addLatest, addSearched, emptySourceData, extraTabs, homeRecent, recentKinds, recentlyOpened, removeLatest, seriesResume, type SourceData,
} from '../src/store/data';
import type { Episode, Item } from '../src/types';

const episode = (id: string, number: number): Episode => ({ id, title: id, season: 1, number, url: id });
const episodes = [episode('e1', 1), episode('e2', 2), episode('e3', 3)];

const watched = (positions: Record<string, number>, last?: string): SourceData => ({
  ...emptySourceData(),
  progress: Object.keys(positions).reduce(
    (all, id) => ({ ...all, [id]: { position: positions[id], duration: 1000 } }),
    {},
  ),
  lastEpisode: last ? { show: last } : {},
});

const where = (data: SourceData) => {
  const found = seriesResume(data, 'show', episodes);
  return found && [found.episode.id, found.position];
};

describe('resuming a series', () => {
  it('returns to the episode watched last, at the same moment', () => {
    // e3 was sampled earlier, but e2 is what was on last.
    expect(where(watched({ e2: 420, e3: 60 }, 'e2'))).toEqual(['e2', 420]);
  });

  it('moves to the next episode when the last one was finished', () => {
    expect(where(watched({ e1: 990 }, 'e1'))).toEqual(['e2', 0]);
  });

  it('offers nothing before watching, or after the final episode', () => {
    expect(where(watched({}))).toBeNull();
    expect(where(watched({ e3: 1000 }, 'e3'))).toBeNull();
  });

  it('works with progress saved by the previous version', () => {
    expect(where(watched({ e1: 1000, e2: 300 }))).toEqual(['e2', 300]);
  });
});

const item = (id: string): Item => ({ id, kind: 'movie', name: id, categoryId: '1' });

describe('removing from Latest', () => {
  it('takes the item out of the section and out of Home', () => {
    let data = emptySourceData();
    for (const id of ['a', 'b', 'c']) data = addLatest(data, item(id));
    data = removeLatest(data, item('b'));
    expect(data.latest.movie.map((i) => i.id)).toEqual(['c', 'a']);
    expect(recentlyOpened(data).map((i) => i.id)).toEqual(['c', 'a']);
    // Home only shows series unless it is set to show everything.
    expect(homeRecent(data)).toEqual([]);
    expect(homeRecent(data, ['movie', 'live']).map((i) => i.id)).toEqual(['c', 'a']);
    expect(recentKinds('all')).toEqual(['movie', 'series', 'live']);
    expect(recentKinds(undefined)).toEqual(['series']);
    expect(recentKinds(['live', 'bogus'])).toEqual(['live']);
  });

  it('keeps YouTube hidden for anyone who hid it before tabs could be ticked', () => {
    expect(extraTabs({})).toEqual(['favorites', 'youtube']);
    expect(extraTabs({ youtubeTab: false })).toEqual(['favorites']);
    expect(extraTabs({ youtubeTab: true, extraTabs: [] })).toEqual([]);
    expect(extraTabs({ extraTabs: ['youtube', 'bogus'] })).toEqual(['youtube']);
  });

  it('takes a series out of Home too', () => {
    const show = (id: string): Item => ({ ...item(id), kind: 'series' });
    let data = emptySourceData();
    for (const id of ['a', 'b', 'c']) data = addLatest(data, show(id));
    expect(homeRecent(data).map((i) => i.id)).toEqual(['c', 'b', 'a']);
    data = removeLatest(data, show('b'));
    expect(homeRecent(data).map((i) => i.id)).toEqual(['c', 'a']);
  });

  it('stays removed when it was the only one', () => {
    const data = removeLatest(addLatest(emptySourceData(), item('a')), item('a'));
    expect(recentlyOpened(data)).toEqual([]);
  });
});

describe('search history', () => {
  it('keeps what was opened, newest first, without repeats', () => {
    let data = emptySourceData();
    for (const id of ['a', 'b', 'a']) data = addSearched(data, item(id));
    expect(data.searched.map((i) => i.id)).toEqual(['a', 'b']);
  });
});
