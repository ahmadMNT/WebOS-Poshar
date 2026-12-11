import { afterEach, describe, expect, it, vi } from 'vitest';
import { cueCss, placeCues, tvStyleCommands } from '../src/player/subtitleStyle';
import { languageName, trackNames } from '../src/player/trackNames';
import { parseSubtitles, watchTvSubtitles } from '../src/player/tvSubtitles';

describe('track names', () => {
  it('names languages from two or three letter codes', () => {
    expect(languageName('ara')).toBe('العربية');
    expect(languageName('en-US')).toBe('English');
    expect(languageName('und')).toBeUndefined();
  });

  it('numbers repeats and falls back when the stream says nothing', () => {
    expect(trackNames([{ language: 'eng' }, { language: 'en' }, { language: 'ar' }])).toEqual(['English 1', 'English 2', 'العربية']);
    expect(trackNames([{ language: 'und' }, { label: 'Commentary' }])).toEqual(['Track 1', 'Commentary']);
  });
});

// Shapes copied from what an LG TV (webOS 10) sends.
describe('subtitles reported by the TV', () => {
  const message = (subtitleTrackInfo: unknown) =>
    JSON.stringify({ sourceInfo: { programInfo: [{ numSubtitleTracks: 2, subtitleTrackInfo }] } });

  it('reads the list from a video file', () => {
    expect(
      parseSubtitles(message([
        { trackNum: 0, language: 'en', type: 'text', languageName: 'English' },
        { trackNum: 1, language: 'und', type: 'text', languageName: 'Undetermined' },
      ])),
    ).toEqual([
      { index: 0, language: 'en', label: 'English' },
      { index: 1, language: 'und', label: undefined },
    ]);
  });

  it('copes with the empty string sent when there are none', () => {
    expect(parseSubtitles(message(''))).toEqual([]);
  });

  it('ignores other messages', () => {
    expect(parseSubtitles('{"currentTime":{"currentTime":3043}}')).toBeNull();
    expect(parseSubtitles('not json')).toBeNull();
  });
});

describe('asking the TV for subtitles', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('keeps asking when the TV refuses the first time, as a real one does', () => {
    vi.useFakeTimers();
    let requests = 0;
    class Bridge {
      onservicecallback = (_message: string) => {};
      call(uri: string) {
        if (!uri.endsWith('/subscribe')) return;
        const first = ++requests === 1;
        setTimeout(() => {
          this.onservicecallback('{"subscription":true}');
          this.onservicecallback(`{"returnValue":${!first}}`);
          if (!first) this.onservicecallback(JSON.stringify({ sourceInfo: { programInfo: [{ subtitleTrackInfo: [{ trackNum: 0, language: 'ar' }] }] } }));
        }, 10);
      }
      cancel() {}
    }
    vi.stubGlobal('window', { PalmServiceBridge: Bridge, setTimeout: (f: () => void, ms: number) => setTimeout(f, ms) });

    const subtitles = watchTvSubtitles({ mediaId: 'abc' } as unknown as HTMLVideoElement, () => {})!;
    vi.advanceTimersByTime(500);

    expect(requests).toBe(2);
    expect(subtitles.list().map((s) => s.language)).toEqual(['ar']);
    subtitles.stop();
  });
});

describe('subtitle appearance', () => {
  it('translates the settings into what the TV understands', () => {
    expect(tvStyleCommands({ size: 'huge', color: 'yellow', position: 'low', align: 'left' })).toEqual([
      ['setSubtitleFontSize', { fontSize: 4 }],
      ['setSubtitleCharacterColor', { charColor: 'yellow' }],
      ['setSubtitlePosition', { position: -3 }],
    ]);
  });

  it('styles subtitles the page draws itself', () => {
    expect(cueCss({ size: 'normal', color: 'white', position: 'normal', align: 'center' })).toBe('video::cue { color: #ffffff; font-size: 46px; }');
  });
});

describe('placing subtitles the app draws', () => {
  it('moves each line to the chosen height and side', () => {
    const cue: any = { line: 'auto', align: 'center', position: 50 };
    const video = { textTracks: [{ mode: 'showing', activeCues: [cue] }] } as unknown as HTMLVideoElement;
    placeCues(video, { size: 'normal', color: 'white', position: 'low', align: 'right' });
    expect(cue).toMatchObject({ line: -1, align: 'right', position: 'auto', snapToLines: true });
  });
});
