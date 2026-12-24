import { afterEach, describe, expect, it, vi } from 'vitest';
import { guideKeeper, onAir } from '../src/sources/guide';
import { loadGuide } from '../src/sources/xtream';
import { emptyData } from '../src/store/data';
import { cardLook, channelCells, channelRows, favoriteCells, homeCards, posterCells, resultCells } from '../src/ui/sizes';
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
  const steps = ['small', 'normal', 'large', 'huge'] as const;
  const looks = (['tall', 'wide'] as const).flatMap((cardShape) =>
    (['on', 'under'] as const).flatMap((titlePlace) => steps.map((titleSize) => ({ look: cardLook({ cardShape, titlePlace, titleSize }), titlePlace }))));

  it('starts with the list, wide cards, titles on the picture and normal sizes', () => {
    expect(emptyData()).toMatchObject({
      channelLayout: 'list', cardShape: 'wide', titlePlace: 'on', titleSize: 'normal', itemSize: 'normal', tabSize: 'normal',
    });
  });

  it('gets bigger with every step, keeps its shape and fits its space', () => {
    // The height of each window, and the rows that must be whole in it.
    for (const [cells, height] of [[posterCells, 824], [resultCells, 840], [favoriteCells, 760]] as const) {
      for (const { look } of looks) {
        const widths = steps.map((size) => cells(size, look).cellWidth);
        expect([...widths].sort((a, b) => a - b)).toEqual(widths);
        for (const size of steps) {
          const { rows, cellWidth, cellHeight, gapY } = cells(size, look);
          expect(rows * (cellHeight + gapY) - gapY).toBeLessThanOrEqual(height);
          const ratio = cellWidth / (cellHeight - look.label);
          if (look.shape === 'tall') expect(ratio).toBeLessThan(0.8);
          else expect(ratio).toBeGreaterThan(1.5);
        }
      }
    }
  });

  it('makes room for the title only when it is below the picture', () => {
    for (const { look, titlePlace } of looks) expect(look.label > 0).toBe(titlePlace === 'under');
  });

  it('keeps a row on Home inside the space under the title on top', () => {
    for (const { look } of looks) for (const size of steps) expect(homeCards(size, look).cellHeight).toBeLessThanOrEqual(490);
    expect(steps.map((size) => homeCards(size, { shape: 'wide', label: 0 }).visible)).toEqual([7, 6, 5, 4]);
  });

  it('gives every channel in the list room for two lines of name', () => {
    expect(steps.map((size) => channelRows(size, 'normal').rows)).toEqual([8, 8, 7, 6]);
    expect(channelRows('small', 'huge').cellHeight).toBeGreaterThan(110);
    for (const size of steps) expect(channelCells(size).rows * (channelCells(size).cellHeight + 20)).toBeLessThanOrEqual(845);
  });
});

describe('Live TV layout', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  const start = async (saved?: object) => {
    vi.stubGlobal('window', {});
    vi.stubGlobal('navigator', { language: 'en' });
    vi.stubGlobal('localStorage', { getItem: () => (saved ? JSON.stringify({ sources: [], ...saved }) : null) });
    vi.resetModules();
    return (await import('../src/store/store')).getData().channelLayout;
  };

  it('starts as the list, also for someone who had the old default saved', async () => {
    expect(await start()).toBe('list');
    expect(await start({ channelLayout: 'grid' })).toBe('list');
  });

  it('keeps what the viewer picked since', async () => {
    expect(await start({ channelLayout: 'grid', cardShape: 'wide' })).toBe('grid');
    expect(await start({ channelLayout: 'list', cardShape: 'tall' })).toBe('list');
  });
});
