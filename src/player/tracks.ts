/** The audio languages and subtitles of whatever is playing, whichever way it is being played. */
import type Hls from 'hls.js';
import { trackNames, type RawTrack } from './trackNames';
import type { TvSubtitles } from './tvSubtitles';

export interface Track {
  id: number;
  name: string;
  active: boolean;
}

export interface Tracks {
  audio: Track[];
  subtitles: Track[];
  setAudio: (id: number) => void;
  /** null turns subtitles off. */
  setSubtitle: (id: number | null) => void;
}

const named = <T>(list: T[], raw: (t: T) => RawTrack, id: (t: T, i: number) => number, active: (t: T, i: number) => boolean) => {
  const names = trackNames(list.map(raw));
  return list.map((track, i) => ({ id: id(track, i), name: names[i], active: active(track, i) }));
};

export function readTracks(video: HTMLVideoElement, hls?: Hls, tv?: TvSubtitles): Tracks {
  if (hls) {
    return {
      audio: named(hls.audioTracks, (a) => ({ language: a.lang, label: a.name }), (_a, i) => i, (_a, i) => hls.audioTrack === i),
      subtitles: named(hls.subtitleTracks, (s) => ({ language: s.lang, label: s.name }), (_s, i) => i,
        (_s, i) => hls.subtitleDisplay && hls.subtitleTrack === i),
      setAudio: (id) => {
        hls.audioTrack = id;
      },
      setSubtitle: (id) => {
        hls.subtitleDisplay = id !== null;
        hls.subtitleTrack = id ?? -1;
      },
    };
  }

  // The TV's own player. `audioTracks` exists on LG TVs but not in most desktop browsers.
  const audio: any[] = Array.from((video as any).audioTracks ?? []);
  const text = Array.from(video.textTracks ?? []).filter((s) => s.kind === 'subtitles' || s.kind === 'captions');
  const fromTv = tv?.list() ?? [];
  return {
    audio: named(audio, (a) => ({ language: a.language, label: a.label }), (_a, i) => i, (a) => !!a.enabled),
    subtitles: fromTv.length
      ? named(fromTv, (s) => s, (s) => s.index, (s) => tv!.selected() === s.index)
      : named(text, (s) => ({ language: s.language, label: s.label }), (_s, i) => i, (s) => s.mode === 'showing'),
    setAudio: (id) => audio.forEach((a, i) => (a.enabled = i === id)),
    setSubtitle: (id) => {
      if (fromTv.length) tv!.select(id);
      else text.forEach((s, i) => (s.mode = i === id ? 'showing' : 'disabled'));
    },
  };
}
