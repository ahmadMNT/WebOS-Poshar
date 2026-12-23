import { afterEach, describe, expect, it, vi } from 'vitest';
import { guideKeeper, onAir } from '../src/sources/guide';
import { loadGuide } from '../src/sources/xtream';
import { emptyData } from '../src/store/data';
import { channelCells, channelRows, favoriteCells, homeCards, posterCells, resultCells } from '../src/ui/sizes';
import type { Item } from '../src/types';

const account = { server: 'http://host', username: 'u', password: 'p' };
const channel = (id: string): Item => ({ id, kind: 'live', name: id, categoryId: '1' });
const base64 = (text: string) => btoa(String.fromCharCode(...new TextEncoder().encode(text)));

describe('program guide', () => {
  it('decodes titles, sorts them and drops broken entries', async () => {
    const programs = await loadGuide(account, channel('7'), async (url) => {
      expect(url).toContain('action=get_short_epg');
      expect(url).toContain('stream_id=7');
      return {
        epg_listings: [
          { title: base64('Büyük İskender'), start_timestamp: '200', stop_timestamp: '300' },
          { title: 'Plain title!', start_timestamp: 100, stop_timestamp: 200 },
          { title: base64('No length'), start_timestamp: '300', stop_timestamp: '300' },
        ],
      };
    });
    expect(programs.map((p) => p.title)).toEqual(['Plain title!', 'Büyük İskender']);
    expect(onAir(programs, 150).current?.title).toBe('Plain title!');
    expect(onAir(programs, 150).next.map((p) => p.title)).toEqual(['Büyük İskender']);
    expect(onAir(programs, 300).current).toBeUndefined();
  });

  it('copes with a provider that has no guide', async () => {
    expect(await loadGuide(account, channel('7'), async () => [])).toEqual([]);
  });

  it('asks for three channels at a time, once each, and survives a failure', async () => {
    let running = 0;
    let most = 0;
    let calls = 0;
    const guide = guideKeeper(async (item) => {
      calls++;
      most = Math.max(most, ++running);
      await new Promise((done) => setTimeout(done, 5));
      running--;
      if (item.id === '2') throw new Error('offline');
      return [{ title: item.id, start: 0, end: 9e9 }];
    });
    const ids = ['1', '2', '3', '4', '5', '1'];
    const found = await Promise.all(ids.map((id) => guide(channel(id))));
    expect(found.map((p) => p[0]?.title)).toEqual(['1', undefined, '3', '4', '5', '1']);
    expect(most).toBe(3);
    expect(calls).toBe(5);
  });
});

describe('sizes', () => {
  it('starts with the grid and normal sizes', () => {
    expect(emptyData()).toMatchObject({ channelLayout: 'grid', titleSize: 'normal', itemSize: 'normal', tabSize: 'normal' });
  });

  it('gets bigger with every step and always fits its space', () => {
    const steps = ['small', 'normal', 'large', 'huge'] as const;
    for (const cells of [posterCells, channelCells, resultCells, favoriteCells]) {
      const widths = steps.map((size) => cells(size).cellWidth);
      expect([...widths].sort((a, b) => a - b)).toEqual(widths);
      for (const size of steps) {
        const { rows, cellHeight, gapY } = cells(size);
        expect(rows * (cellHeight + gapY)).toBeLessThanOrEqual(845);
      }
    }
    expect(steps.map((size) => homeCards(size).visible)).toEqual([7, 6, 5, 4]);
    expect(steps.map((size) => channelRows(size).rows)).toEqual([10, 8, 7, 6]);
  });
});

describe('Live TV layout on first start', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  const start = async (tv: object, saved?: object) => {
    vi.stubGlobal('window', tv);
    vi.stubGlobal('navigator', { language: 'en' });
    vi.stubGlobal('localStorage', { getItem: () => (saved ? JSON.stringify({ sources: [], ...saved }) : null) });
    vi.resetModules();
    return (await import('../src/store/store')).getData().channelLayout;
  };

  it('is the list on Samsung and the grid elsewhere', async () => {
    expect(await start({ tizen: {} })).toBe('list');
    expect(await start({})).toBe('grid');
  });

  it('keeps what the viewer picked', async () => {
    expect(await start({ tizen: {} }, { channelLayout: 'grid' })).toBe('grid');
    expect(await start({}, { channelLayout: 'list' })).toBe('list');
  });
});
