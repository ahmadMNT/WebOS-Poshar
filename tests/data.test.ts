import { describe, expect, it } from 'vitest';
import {
  ALL, FAVORITES, LATEST, SKIP_CHOICES, addLatest, emptyData, emptySourceData, isFavorite, itemsInCategory,
  replaceSource, resumePosition, sidebarCategories, toggleFavorite, togglePin,
} from '../src/store/data';
import type { Item, Kind } from '../src/types';
import { COLORS, THEMES, savedLook, themeVariables } from '../src/ui/theme';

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

describe('appearance', () => {
  it('is dark until the viewer chooses light', () => {
    expect(emptyData().appearance).toBe('dark');
  });

  it('keeps the chosen highlight color in light, on white pages', () => {
    const dark = themeVariables('classic', 'red', 'dark');
    const light = themeVariables('classic', 'red', 'light');
    expect(light['--bg-rgb']).toBe('255,255,255');
    expect(dark['--bg-rgb']).not.toBe(light['--bg-rgb']);
    expect(light['--g2']).not.toBe(themeVariables('classic', 'gold', 'light')['--g2']);
  });

  it('gives every theme its own look in each color', () => {
    for (const { id } of THEMES) for (const appearance of ['dark', 'light'] as const) {
      const looks = COLORS.map((color) => JSON.stringify(themeVariables(id, color, appearance)));
      expect(new Set(looks).size).toBe(COLORS.length);
      expect(looks.join()).not.toContain('undefined');
    }
  });

  it('keeps text readable on buttons, pages and the color itself', () => {
    const rgb = (c: string) => (c[0] === '#' ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : c.split(',').map(Number));
    const light = (c: string) => rgb(c).map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
      .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
    const contrast = (a: string, b: string) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);
    for (const { id } of THEMES) for (const color of COLORS) for (const appearance of ['dark', 'light'] as const) {
      const v = themeVariables(id, color, appearance);
      const name = `${id} ${color} ${appearance}`;
      expect(contrast(v['--text'], v['--bg-rgb']), name).toBeGreaterThan(7);
      expect(contrast(v['--muted'], v['--bg-rgb']), name).toBeGreaterThan(4.5);
      // Classic writes on its highlight in its own way.
      if (id === 'classic') continue;
      expect(contrast(v['--accent'], v['--bg-rgb']), name).toBeGreaterThan(4.5);
      expect(contrast(v['--on-accent'], v['--accent']), name).toBeGreaterThan(3);
      for (const stop of v['--fill'].match(/#[0-9a-f]{6}/g)!) expect(contrast(v['--on-fill'], stop), name).toBeGreaterThan(3);
    }
  });

  it('reads what older versions saved, when the theme was only a color', () => {
    expect(savedLook({ theme: 'ruby' })).toEqual({ theme: 'classic', color: 'red' });
    expect(savedLook({ theme: 'sapphire' })).toEqual({ theme: 'classic', color: 'blue' });
    expect(savedLook({ theme: 'emerald' })).toEqual({ theme: 'classic', color: 'green' });
    expect(savedLook({})).toEqual({ theme: 'classic', color: 'gold' });
    expect(savedLook({ theme: 'cinema', color: 'green' })).toEqual({ theme: 'cinema', color: 'green' });
  });
});


describe('editing a playlist', () => {
  it('changes its details and keeps everything saved for it', () => {
    const before = {
      ...emptyData(),
      sources: [
        { id: '1', type: 'xtream' as const, name: 'Home', server: 'http://a.example', username: 'u', password: 'p' },
        { id: '2', type: 'm3u' as const, name: 'Other', url: 'http://b.example/list.m3u' },
      ],
      activeId: '1',
      perSource: { '1': { ...emptySourceData(), favorites: [item('a')] } },
    };
    const after = replaceSource(before, { id: '1', type: 'xtream', name: 'Living room', server: 'http://c.example', username: 'u2', password: 'p2' });
    expect(after.sources[0]).toMatchObject({ id: '1', name: 'Living room', server: 'http://c.example', username: 'u2', password: 'p2' });
    expect(after.sources[1]).toEqual(before.sources[1]);
    expect(after.activeId).toBe('1');
    expect(after.perSource['1'].favorites).toHaveLength(1);
  });
});
