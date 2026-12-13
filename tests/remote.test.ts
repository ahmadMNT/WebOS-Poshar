import { describe, expect, it, vi } from 'vitest';
import { createRemote, type RemoteTv } from '../src/remote/protocol';

function setup() {
  const tv: RemoteTv = {
    state: () => ({ name: 'LG TV', playing: null }),
    press: vi.fn(),
    section: vi.fn(),
    volume: vi.fn(),
    pointer: vi.fn(),
    track: vi.fn(),
    channels: async () => ({ recent: [], favorites: [] }),
    search: vi.fn(async () => []),
    play: vi.fn(async () => {}),
    playlists: () => [],
    addPlaylist: vi.fn(async () => {
      throw new Error('The server rejected this username or password.');
    }),
    updatePlaylist: vi.fn(async () => {}),
    removePlaylist: vi.fn(),
  };
  let pairing = { token: 'secret', code: '4827' };
  let time = 0;
  const answer = createRemote(tv, () => pairing, () => (pairing = { ...pairing, code: '1111' }), () => time);
  const ask = async (method: string, params: object = {}, token: string | undefined = 'secret') =>
    JSON.parse(await answer(JSON.stringify({ method, params, token })));
  return { tv, ask, answer, wait: (ms: number) => (time += ms) };
}

describe('phone remote', () => {
  it('does nothing for a phone without the secret', async () => {
    const { tv, ask } = setup();
    expect(await ask('key', { key: 'ok' }, 'wrong')).toEqual({ ok: false, error: 'unauthorized' });
    expect(await ask('key', { key: 'ok' }, '')).toEqual({ ok: false, error: 'unauthorized' });
    expect(tv.press).not.toHaveBeenCalled();
  });

  it('trades the typed code for the secret', async () => {
    const { ask } = setup();
    expect((await ask('pair', { code: '4827' }, '')).result).toEqual({ token: 'secret', name: 'LG TV' });
  });

  it('pauses and changes the code after five wrong guesses', async () => {
    const { ask, wait } = setup();
    for (let i = 0; i < 5; i++) expect((await ask('pair', { code: '0000' }, '')).error).toBe('code');
    expect((await ask('pair', { code: '1111' }, '')).error).toBe('wait');
    wait(61000);
    expect((await ask('pair', { code: '4827' }, '')).error).toBe('code');
    expect((await ask('pair', { code: '1111' }, '')).ok).toBe(true);
  });

  it('passes buttons, pointer moves and tracks to the TV', async () => {
    const { tv, ask } = setup();
    await ask('key', { key: 'channelUp' });
    await ask('pointer', { action: 'move', dx: 12, dy: -3 });
    await ask('track', { type: 'subtitles', id: null });
    await ask('play', { id: 7, kind: 'live' });
    expect(tv.press).toHaveBeenCalledWith('channelUp');
    expect(tv.pointer).toHaveBeenCalledWith('move', 12, -3);
    expect(tv.track).toHaveBeenCalledWith('subtitles', null);
    expect(tv.play).toHaveBeenCalledWith('7', 'live');
  });

  it('refuses things it does not know', async () => {
    const { tv, ask, answer } = setup();
    expect((await ask('key', { key: 'power' })).ok).toBe(false);
    expect((await ask('format-disk')).ok).toBe(false);
    expect(JSON.parse(await answer('not json')).ok).toBe(false);
    expect(tv.press).not.toHaveBeenCalled();
  });

  it('tells the phone why a playlist could not be added', async () => {
    const { ask } = setup();
    expect(await ask('addPlaylist', { type: 'xtream', address: 'x' })).toEqual({
      ok: false,
      error: 'The server rejected this username or password.',
    });
  });

  it('changes a saved playlist by id', async () => {
    const { tv, ask } = setup();
    const answer = await ask('updatePlaylist', { id: '7', type: 'xtream', name: 'Home', address: 'h', username: 'u', password: '' });
    expect(answer.ok).toBe(true);
    expect(tv.updatePlaylist).toHaveBeenCalledWith('7', { type: 'xtream', name: 'Home', address: 'h', username: 'u', password: '' });
  });
});
