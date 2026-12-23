import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import script from '../mobile/shared/src/commonMain/composeResources/files/youtube.js?raw';

/** Runs the script in a made-up page and returns that page's window. */
function open(host = 'm.youtube.com', extra: Record<string, unknown> = {}, page: Record<string, unknown> = {}) {
  const listeners: Record<string, (event: object) => void> = {};
  const window: any = { addEventListener: (name: string, run: (event: object) => void) => (listeners[name] = run), ...extra };
  const document = { querySelector: () => null, addEventListener: () => {}, body: null, ...page };
  const saved = new Map<string, string>();
  const history = { length: 5, go: vi.fn(), back: vi.fn() };
  const json = { parse: JSON.parse };
  new Function('window', 'location', 'document', 'navigator', 'sessionStorage', 'history', 'JSON', 'setInterval', script)(
    window, { hostname: host, search: '?jptv=en' }, document, { userAgent: extra.agent ?? 'iPhone' },
    { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => saved.set(k, v) }, history, json, () => 0,
  );
  const back = (repeat = false) => listeners.keydown({ keyCode: 461, repeat });
  return { window, json, history, back };
}

const video = (id: string) => ({ videoRenderer: { videoId: id } });

describe('YouTube ad filter', () => {
  it('takes ads out of a video and keeps the rest', () => {
    const { json } = open();
    const text = JSON.stringify({
      adPlacements: [1], playerAds: [2], adSlots: [3], videoDetails: { title: 'A film' }, streamingData: { formats: [{ itag: 18 }] },
    });
    expect(json.parse(text)).toEqual({ videoDetails: { title: 'A film' }, streamingData: { formats: [{ itag: 18 }] } });
  });

  it('takes ads out of lists, wherever they sit', () => {
    const { json } = open();
    const ad = { adSlotRenderer: {} };
    const text = JSON.stringify({
      home: [{ richItemRenderer: { content: ad } }, { richItemRenderer: { content: video('1') } }],
      search: [{ itemSectionRenderer: { contents: [ad] } }, { itemSectionRenderer: { contents: [ad, video('2')] } }],
      shorts: [{ command: { reelWatchEndpoint: { adClientParams: { isAd: true } } } }, { command: { reelWatchEndpoint: { videoId: '3' } } }],
    });
    expect(json.parse(text)).toEqual({
      home: [{ richItemRenderer: { content: video('1') } }],
      search: [{ itemSectionRenderer: { contents: [video('2')] } }],
      shorts: [{ command: { reelWatchEndpoint: { videoId: '3' } } }],
    });
  });

  it('cleans the data the first page comes with', () => {
    const { window } = open();
    window.ytInitialPlayerResponse = { adPlacements: [1], videoDetails: {} };
    expect(window.ytInitialPlayerResponse).toEqual({ videoDetails: {} });
  });

  it('leaves other data and other sites alone', () => {
    const { json } = open();
    expect(json.parse('{"list":[1,null,"adPlacements"],"none":null}')).toEqual({ list: [1, null, 'adPlacements'], none: null });
    expect(json.parse('3')).toBe(3);
    expect(open('accounts.google.com').window.jptvYoutube).toBeUndefined();
    expect(open('notyoutube.com').window.jptvYoutube).toBeUndefined();
  });

  it('mutes and skips an ad that plays anyway, then turns the sound back on', () => {
    const player = { currentTime: 1, duration: 30, muted: false };
    const click = vi.fn();
    let ad = true;
    const { window } = open('m.youtube.com', {}, {
      querySelector: (what: string) => (what.includes('ad-showing') ? (ad ? {} : null) : what.includes('skip') ? { click } : player),
    });
    window.jptvYoutube.skipAd();
    expect(player).toEqual({ currentTime: 30, duration: 30, muted: true });
    expect(click).toHaveBeenCalled();
    ad = false;
    window.jptvYoutube.skipAd();
    expect(player.muted).toBe(false);
  });
});

describe('leaving YouTube on a TV', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('goes back to JPtv after three quick presses, but not three slow ones', () => {
    const { back, history } = open('www.youtube.com', { agent: 'Web0S' });
    for (let i = 0; i < 3; i++) {
      back();
      vi.advanceTimersByTime(1000);
    }
    expect(history.go).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2000);
    history.length = 8;
    for (let i = 0; i < 3; i++) back();
    expect(history.go).toHaveBeenCalledWith(-4);
  });

  it('closes the Android TV page when Back is held', () => {
    const close = vi.fn();
    const { back } = open('www.youtube.com', { JptvShell: { close } });
    back();
    for (let i = 0; i < 10; i++) back(true);
    expect(close).toHaveBeenCalledTimes(1);
  });
});
