import Hls from 'hls.js';
import mpegts from 'mpegts.js';
import type { Attempt } from './attempts';
import type { SubtitleStyle } from './subtitleStyle';
import { readTracks } from './tracks';
import { watchTvSubtitles } from './tvSubtitles';

/** How much of a live channel is kept so you can rewind it (the longest skip is 5 minutes). */
const KEEP_SECONDS = 360;

/**
 * Starts one attempt on the video element. Returns how to tear it down and how to read its
 * audio and subtitle tracks; `onTracks` is called when the TV reports new ones.
 */
export function startStream(
  video: HTMLVideoElement,
  { url, engine }: Attempt,
  live: boolean,
  onFail: () => void,
  onTracks: () => void,
  subtitleStyle: () => SubtitleStyle,
) {
  let over = false;
  let hls: Hls | undefined;
  let ts: ReturnType<typeof mpegts.createPlayer> | undefined;
  const fail = () => {
    if (over) return;
    over = true;
    onFail();
  };

  video.onerror = fail;
  if (engine === 'hls') {
    if (Hls.isSupported()) {
      hls = new Hls({ backBufferLength: KEEP_SECONDS });
      hls.on(Hls.Events.ERROR, (_event, data) => data.fatal && fail());
      hls.loadSource(url);
      hls.attachMedia(video);
    } else setTimeout(fail, 0);
  } else if (engine === 'mpegts') {
    if (mpegts.isSupported()) {
      ts = mpegts.createPlayer(
        { type: 'mpegts', isLive: live, url },
        {
          autoCleanupSourceBuffer: true,
          autoCleanupMaxBackwardDuration: KEEP_SECONDS,
          autoCleanupMinBackwardDuration: KEEP_SECONDS - 40,
          lazyLoad: false,
        },
      );
      ts.on(mpegts.Events.ERROR, fail);
      ts.attachMediaElement(video);
      ts.load();
    } else setTimeout(fail, 0);
  } else {
    video.src = url;
  }
  const tv = engine === 'native' ? watchTvSubtitles(video, onTracks, subtitleStyle) : undefined;
  video.play()?.catch(() => {});

  return {
    tracks: () => readTracks(video, hls, tv),
    stop: () => {
      over = true;
      video.onerror = null;
      tv?.stop();
      hls?.destroy();
      ts?.destroy();
      video.pause();
      video.removeAttribute('src');
      video.load();
    },
  };
}

/** The part of the stream that can be jumped around in. */
export function playableRange(video: HTMLVideoElement): { start: number; end: number } {
  for (const ranges of [video.seekable, video.buffered]) {
    if (!ranges.length) continue;
    const start = ranges.start(0);
    const end = ranges.end(ranges.length - 1);
    if (isFinite(end) && end > start) return { start, end };
  }
  return { start: 0, end: 0 };
}
