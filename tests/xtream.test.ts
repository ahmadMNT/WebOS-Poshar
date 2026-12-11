import { describe, expect, it } from 'vitest';
import { apiUrl, loadCatalog, loadDetails, normalizeServer, signIn, streamUrl, toEpisodes } from '../src/sources/xtream';

const account = { server: 'http://host:8080', username: 'me@x', password: 'p&ss' };

describe('addresses', () => {
  it('accepts the server the way people type it', () => {
    expect(normalizeServer(' host:8080/ ')).toBe('http://host:8080');
    expect(normalizeServer('https://host/get.php?username=a&password=b')).toBe('https://host');
    expect(normalizeServer('http://host/player_api.php')).toBe('http://host');
    expect(normalizeServer('http://host/panel/')).toBe('http://host/panel');
  });

  it('escapes the username and password', () => {
    expect(apiUrl(account)).toBe('http://host:8080/player_api.php?username=me%40x&password=p%26ss');
    expect(streamUrl(account, 'live', '7', 'ts')).toBe('http://host:8080/live/me%40x/p%26ss/7.ts');
  });
});

describe('signIn', () => {
  it('accepts an active account', async () => {
    const result = await signIn(account, async () => ({ user_info: { auth: 1, status: 'Active', exp_date: '1900000000' } }));
    expect(result.expires?.getFullYear()).toBe(2030);
  });

  it('explains a wrong password and an expired account', async () => {
    await expect(signIn(account, async () => ({ user_info: { auth: 0 } }))).rejects.toThrow(/rejected/);
    await expect(signIn(account, async () => ({ user_info: { auth: 1, status: 'Expired' } }))).rejects.toThrow(/expired/);
  });
});

describe('catalog', () => {
  it('builds channels with a fallback address and skips broken rows', async () => {
    const catalog = await loadCatalog(account, 'live', async (url) =>
      url.includes('categories')
        ? [{ category_id: 3, category_name: 'News' }]
        : [{ stream_id: 7, name: 'One', category_id: 3, num: 1 }, { name: 'No id' }, null],
    );
    expect(catalog.categories).toEqual([{ id: '3', name: 'News' }]);
    expect(catalog.items).toHaveLength(1);
    expect(catalog.items[0].url).toMatch(/\/7\.m3u8$/);
    expect(catalog.items[0].altUrl).toMatch(/\/7\.ts$/);
  });

  it('copes with a server that sends an object instead of a list', async () => {
    const catalog = await loadCatalog(account, 'movie', async () => ({}));
    expect(catalog).toEqual({ categories: [], items: [] });
  });
});

describe('series', () => {
  it('reads episodes sent as seasons and sorts them', () => {
    const episodes = toEpisodes(account, {
      '2': [{ id: '21', episode_num: 1, season: 2 }],
      '1': [{ id: '12', episode_num: 2, season: 1 }, { id: '11', episode_num: 1, season: 1, container_extension: 'mkv' }],
    });
    expect(episodes.map((e) => e.id)).toEqual(['11', '12', '21']);
    expect(episodes[0].url).toMatch(/\/series\/.*\/11\.mkv$/);
  });

  it('returns details with episodes', async () => {
    const details = await loadDetails(account, { id: '5', kind: 'series', name: 'S', categoryId: '1' }, async () => ({
      info: { plot: 'About it', releaseDate: '2024-01-02', backdrop_path: ['http://x/b.jpg'] },
      episodes: [[{ id: '1', episode_num: 1 }]],
    }));
    expect(details).toMatchObject({ plot: 'About it', year: '2024', backdrop: 'http://x/b.jpg' });
    expect(details.episodes).toHaveLength(1);
  });
});
