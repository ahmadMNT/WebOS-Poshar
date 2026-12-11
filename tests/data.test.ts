import { describe, expect, it } from 'vitest';
import {
  ALL, FAVORITES, LATEST, SKIP_CHOICES, addLatest, emptySourceData, isFavorite, itemsInCategory,
  resumePosition, sidebarCategories, toggleFavorite, togglePin,
} from '../src/store/data';
import type { Item, Kind } from '../src/types';

const item = (id: string, kind: Kind = 'live', categoryId = '1'): Item => ({ id, kind, name: id, categoryId });

describe('favorites', () => {
  it('adds and removes, keeping each section separate', () => {
    let data = toggleFavorite(emptySourceData(), item('1', 'live'));
    data = toggleFavorite(data, item('1', 'movie'));
    expect(data.favorites).toHaveLength(2);
    data = toggleFavorite(data, item('1', 'live'));
    expect(isFavorite(data, item('1', 'live'))).toBe(false);
    expect(itemsInCategory(data, 'movie', [], FAVORITES).map((i) => i.id)).toEqual(['1']);
    expect(itemsInCategory(data, 'live', [], FAVORITES)).toEqual([]);
  });
});

describe('latest', () => {
  it('keeps 20, newest first, per section', () => {
    let data = emptySourceData();
    for (let i = 1; i <= 25; i++) data = addLatest(data, item(String(i)));
    data = addLatest(data, item('x', 'series'));
    const live = itemsInCategory(data, 'live', [], LATEST);
    expect(live).toHaveLength(20);
    expect(live[0].id).toBe('25');
    expect(live[19].id).toBe('6');
    expect(data.latest.series).toHaveLength(1);
  });

  it('moves a reopened item to the front without duplicating it', () => {
    let data = emptySourceData();
    for (const id of ['a', 'b', 'a']) data = addLatest(data, item(id));
    expect(data.latest.live.map((i) => i.id)).toEqual(['a', 'b']);
  });
});

describe('pinned categories', () => {
  const categories = [{ id: '1', name: 'News' }, { id: '2', name: 'Sports' }, { id: '3', name: 'Kids' }];

  it('lists All, Favorites, Latest, then pinned categories above the rest, once', () => {
    const data = togglePin(emptySourceData(), 'live', '3');
    const names = sidebarCategories(categories, data.pinned.live).map((c) => c.name);
    expect(names).toEqual(['All', 'Favorites', 'Latest', 'Kids', 'News', 'Sports']);
    expect(data.pinned.movie).toEqual([]);
  });

  it('unpins on the second press and ignores categories that no longer exist', () => {
    let data = togglePin(emptySourceData(), 'live', '3');
    data = togglePin(data, 'live', '3');
    expect(data.pinned.live).toEqual([]);
    expect(sidebarCategories(categories, ['gone']).filter((c) => c.pinned)).toEqual([]);
  });

  it('filters titles by category', () => {
    const items = [item('a', 'live', '1'), item('b', 'live', '2')];
    expect(itemsInCategory(emptySourceData(), 'live', items, '2').map((i) => i.id)).toEqual(['b']);
    expect(itemsInCategory(emptySourceData(), 'live', items, ALL)).toHaveLength(2);
  });
});

describe('resume', () => {
  const at = (position: number) => resumePosition({ ...emptySourceData(), progress: { m: { position, duration: 1000 } } }, 'm');

  it('resumes only in the middle of a video', () => {
    expect(at(3)).toBe(0);
    expect(at(10)).toBe(10);
    expect(at(500)).toBe(500);
    expect(at(990)).toBe(0);
  });
});

it('offers the requested skip times', () => {
  expect(SKIP_CHOICES).toEqual([5, 10, 15, 30, 60, 120, 300]);
});
