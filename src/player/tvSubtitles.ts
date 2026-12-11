/**
 * Subtitles inside a video file (MKV, MP4, TS) don't reach the web page on LG TVs.
 * The TV's own media service lists them and draws them, so we ask it.
 */
import { tvStyleCommands, type SubtitleStyle } from './subtitleStyle';
import type { RawTrack } from './trackNames';

export interface TvSubtitle extends RawTrack {
  index: number;
}

export interface TvSubtitles {
  list: () => TvSubtitle[];
  /** Index of the one showing, or null when subtitles are off. */
  selected: () => number | null;
  select: (index: number | null) => void;
  stop: () => void;
}

interface Bridge {
  onservicecallback: (message: string) => void;
  call: (uri: string, parameters: string) => void;
  cancel: () => void;
}

const SERVICE = 'luna://com.webos.media/';

/** Reads the subtitle list from one message of the media service; null if it is about something else. */
export function parseSubtitles(message: string): TvSubtitle[] | null {
  try {
    const program = JSON.parse(message).sourceInfo?.programInfo?.[0];
    if (!program) return null;
    // The TV sends an empty string instead of an empty list.
    const tracks: any[] = Array.isArray(program.subtitleTrackInfo) ? program.subtitleTrackInfo : [];
    return tracks.map((track, i) => ({
      index: typeof track.trackNum === 'number' ? track.trackNum : i,
      language: track.language,
      label: track.language === 'und' ? undefined : track.languageName,
    }));
  } catch {
    return null;
  }
}

/** Returns nothing outside an LG TV. */
export function watchTvSubtitles(
  video: HTMLVideoElement,
  onChange: () => void,
  style?: () => SubtitleStyle,
): TvSubtitles | undefined {
  const PalmServiceBridge = (window as any).PalmServiceBridge as (new () => Bridge) | undefined;
  if (!PalmServiceBridge) return undefined;

  let tracks: TvSubtitle[] = [];
  let selected: number | null = null;
  let subscription: Bridge | undefined;
  let attempt: Bridge | undefined;
  let tries = 0;
  let timer = 0;
  const mediaId = () => (video as any).mediaId as string | undefined;

  const call = (method: string, parameters: Record<string, unknown>) => {
    const bridge = new PalmServiceBridge();
    bridge.onservicecallback = () => {};
    bridge.call(SERVICE + method, JSON.stringify({ mediaId: mediaId(), ...parameters }));
  };

  // The TV refuses until its player has opened the stream, so keep asking for a few seconds.
  // The track list is sent only once, right after that, so don't ask rarely.
  const subscribe = () => {
    if (subscription || tries++ > 300) return;
    if (!mediaId()) {
      timer = window.setTimeout(subscribe, 60);
      return;
    }
    attempt?.cancel();
    const bridge = new PalmServiceBridge();
    attempt = bridge;
    bridge.onservicecallback = (message) => {
      if (message.indexOf('"returnValue":false') >= 0) {
        clearTimeout(timer);
        timer = window.setTimeout(subscribe, 60);
        return;
      }
      // The TV first echoes {"subscription":true}, even to a request it then refuses.
      // Only "returnValue":true means we are in.
      if (message.indexOf('"returnValue":true') >= 0) subscription = bridge;
      const found = parseSubtitles(message);
      if (!found) return;
      tracks = found;
      // Start with subtitles off, matching what the menu shows.
      if (found.length) call('setSubtitleEnable', { enable: false });
      onChange();
    };
    bridge.call(SERVICE + 'subscribe', JSON.stringify({ mediaId: mediaId(), subscribe: true }));
  };
  subscribe();

  return {
    list: () => tracks,
    selected: () => selected,
    select: (index) => {
      selected = index;
      call('setSubtitleEnable', { enable: index !== null });
      if (index !== null) {
        call('selectTrack', { type: 'text', index });
        if (style) tvStyleCommands(style()).forEach(([method, parameters]) => call(method, parameters));
      }
      onChange();
    },
    stop: () => {
      clearTimeout(timer);
      tries = Infinity;
      attempt?.cancel();
    },
  };
}
