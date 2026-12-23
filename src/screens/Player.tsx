/**
 * Full-screen video.
 *
 * Movies and series: a progress bar you can select (◀ ▶ pick a moment, OK goes there) and icon buttons:
 * episodes, restart, previous, play/pause, next, subtitles, audio. A series moves on to the next episode
 * by itself, and offers a button to do so just before the end.
 *
 * Live TV: controls hidden, ◀ ▶ skip and ▲ ▼ change channel.
 */
import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { t, episodeTag, episodeTitle } from '../i18n';
import { focusDefault, focusElement } from '../nav/focus';
import { useKeys } from '../nav/keys';
import { attemptsFor } from '../player/attempts';
import { playableRange, startStream } from '../player/engine';
import { cueCss, placeCues } from '../player/subtitleStyle';
import { formatStep, formatTime, seekTarget } from '../player/time';
import { useNowPlaying } from '../remote/nowPlaying';
import { useRouter } from '../router';
import { SKIP_CHOICES, isFavorite, resumePosition } from '../store/data';
import { addLatest, getData, saveProgress, setData, setLastEpisode, sourceData, useData } from '../store/store';
import type { Episode, Item } from '../types';
import { favorite } from '../ui/Cards';
import { EpisodePanel } from '../ui/EpisodePanel';
import { Focusable } from '../ui/Focusable';
import {
  AudioIcon, BackwardIcon, EpisodesIcon, ForwardIcon, HeartIcon, NextIcon, PauseIcon, PlayIcon, PreviousIcon, RestartIcon, SubtitlesIcon,
} from '../ui/icons';
import { themeVariables } from '../ui/theme';
import { toast } from '../ui/toast';

interface Props {
  item: Item;
  queue?: Item[];
  episode?: Episode;
  episodes?: Episode[];
  active: boolean;
}

type Mode = 'hidden' | 'peek' | 'controls';
type Menu = 'skip' | 'audio' | 'subtitles';
const HIDE_AFTER = 5000;
/** The title and the hint about the remote's buttons, shown when something starts. */
const PEEK_FOR = 3000;
const GIVE_UP_AFTER = 20000;
/** The "Next episode" button appears this close to the end (less for very short videos). */
const NEXT_OFFER_SECONDS = 60;

export function Player({ item: first, queue, episode: firstEpisode, episodes, active }: Props) {
  const router = useRouter();
  const data = useData();
  const saved = sourceData(data);
  const step = data.skipSeconds;

  const [item, setItem] = useState(first);
  const [episode, setEpisode] = useState(firstEpisode);
  const [attempt, setAttempt] = useState(0);
  const [run, setRun] = useState(0);
  const [status, setStatus] = useState<'loading' | 'playing' | 'error'>('loading');
  const [paused, setPaused] = useState(false);
  const [mode, setMode] = useState<Mode>('peek');
  /** Which list of choices is open above the controls. */
  const [menu, setMenu] = useState<Menu | null>(null);
  const [activity, setActivity] = useState(0);
  const [browsing, setBrowsing] = useState(false);
  /** Whether closing the episode menu should start the video again. */
  const resumeAfterBrowsing = useRef(false);
  /** The viewer pressed Back on the "Next episode" button. */
  const [declined, setDeclined] = useState(false);
  const [, setTick] = useState(0);
  const video = useRef<HTMLVideoElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const giveUp = useRef(0);
  const stream = useRef<ReturnType<typeof startStream> | undefined>(undefined);
  const resumed = useRef(false);
  /** An episode already marked as watched, so leaving it doesn't overwrite that. */
  const finishedId = useRef('');
  /** Set when the controls open because of ◀ ▶, so the progress bar gets the focus. */
  const focusBar = useRef(false);
  /** The moment picked on the progress bar with ◀ ▶. Nothing loads until OK is pressed. */
  const picked = useRef<number | null>(null);
  const [hint, setHint] = useState(true);

  const live = item.kind === 'live';
  const url = episode?.url ?? item.url;
  const progressId = episode?.id ?? item.id;
  const attempts = useMemo(() => (url ? attemptsFor(url, live ? item.altUrl : undefined) : []), [url]);

  const episodeIndex = episode && episodes ? episodes.findIndex((e) => e.id === episode.id) : -1;
  const previousEpisode = episodeIndex > 0 ? episodes![episodeIndex - 1] : undefined;
  const nextEpisode = episodeIndex >= 0 ? episodes![episodeIndex + 1] : undefined;

  const remember = () => {
    const v = video.current;
    if (live || finishedId.current === progressId) return;
    if (v && v.currentTime > 0 && isFinite(v.duration)) saveProgress(progressId, v.currentTime, v.duration);
  };

  useEffect(() => {
    if (episode) setLastEpisode(item.id, episode.id);
  }, [episode?.id]);

  useEffect(() => {
    const v = video.current!;
    if (!attempts[attempt]) {
      setStatus('error');
      return;
    }
    setStatus('loading');
    resumed.current = false;
    finishedId.current = '';
    const next = () => {
      clearTimeout(giveUp.current);
      if (attempt + 1 < attempts.length) setAttempt(attempt + 1);
      else setStatus('error');
    };
    const playing = startStream(v, attempts[attempt], live, next, () => setTick((tick) => tick + 1),
      () => getData().subtitleStyle);
    stream.current = playing;
    giveUp.current = window.setTimeout(next, GIVE_UP_AFTER);
    const autosave = setInterval(remember, 5000);
    // The TV can close or hide the app at any moment (Home button): save then too.
    document.addEventListener('visibilitychange', remember);
    return () => {
      clearTimeout(giveUp.current);
      clearInterval(autosave);
      document.removeEventListener('visibilitychange', remember);
      remember();
      playing.stop();
      stream.current = undefined;
    };
  }, [url, attempt, run]);

  const v = video.current;
  const range = v ? playableRange(v) : { start: 0, end: 0 };
  const position = v?.currentTime ?? 0;
  const duration = v && isFinite(v.duration) ? v.duration : 0;
  const nearEnd =
    !!nextEpisode && duration > 0 && status !== 'error' && duration - position <= Math.min(NEXT_OFFER_SECONDS, duration * 0.1);
  const offerNext = nearEnd && !declined && !browsing;

  // Hide the controls after a few quiet seconds, but not while paused.
  useEffect(() => {
    if (mode === 'hidden' || paused || browsing) return;
    const timer = setTimeout(() => {
      setMode('hidden');
      setMenu(null);
      picked.current = null;
    }, mode === 'peek' ? PEEK_FOR : menu || picked.current !== null ? HIDE_AFTER * 2 : HIDE_AFTER);
    return () => clearTimeout(timer);
  }, [mode, paused, browsing, menu, activity, progressId]);

  // The hint has its own clock: while paused, or skipping again and again, the rest stays but it goes.
  const peeking = mode === 'peek';
  useEffect(() => {
    if (!peeking) return;
    setHint(true);
    const timer = setTimeout(() => setHint(false), PEEK_FOR);
    return () => clearTimeout(timer);
  }, [peeking, progressId]);

  // Place the focus when the controls open or the error message appears, and only then:
  // buffering after a skip must not pull it off the progress bar.
  const failed = status === 'error';
  useEffect(() => {
    if (!active) return;
    const timer = setTimeout(() => {
      if (failed) focusDefault(root.current);
      else if (mode === 'controls') {
        if (focusBar.current) focusElement(root.current?.querySelector('.seekbar'));
        else focusDefault(root.current?.querySelector('[data-zone="controls"]') ?? null);
        focusBar.current = false;
      }
    }, 30);
    return () => clearTimeout(timer);
  }, [mode, failed, active]);

  const touch = () => setActivity((a) => a + 1);

  const togglePlay = () => {
    const player = video.current!;
    if (player.paused) player.play()?.catch(() => {});
    else player.pause();
  };

  const skip = (direction: 1 | -1) => {
    const player = video.current!;
    const { start, end } = playableRange(player);
    const seconds = getData().skipSeconds;
    touch();
    if (live && mode === 'hidden') setMode('peek');
    if (live && end - start < 8) return toast(t('cantRewind'));
    if (end <= start) return;
    // Stay a few seconds behind the live edge so playback doesn't stall.
    const target = seekTarget(player.currentTime, direction * seconds, start, live ? end - 3 : end - 1);
    player.currentTime = target;
    const moved = t(direction > 0 ? 'skippedForward' : 'skippedBack', { step: formatStep(seconds) });
    toast(live && direction > 0 && target >= end - 4 ? t('backToLive') : moved);
  };

  /** Moves the dot on the progress bar without moving the video, so it can be pressed many times in a row. */
  const pickMoment = (direction: 1 | -1) => {
    const player = video.current!;
    const { start, end } = playableRange(player);
    touch();
    if (end <= start) return;
    picked.current = seekTarget(picked.current ?? player.currentTime, direction * getData().skipSeconds, start, end - 1);
  };

  const goToPicked = () => {
    if (picked.current === null) return;
    video.current!.currentTime = picked.current;
    picked.current = null;
    touch();
  };

  const forgetPicked = () => {
    if (picked.current === null) return;
    picked.current = null;
    touch();
  };

  /** The pointer can click anywhere on the progress bar to jump there. */
  const seekTo = (event: MouseEvent) => {
    // OK on the remote also "clicks", but with no position: it goes to the picked moment, or plays and pauses.
    if (!event.detail) return picked.current === null ? togglePlay() : goToPicked();
    picked.current = null;
    const bar = (event.currentTarget as HTMLElement).querySelector('.bar')!.getBoundingClientRect();
    const share = Math.min(1, Math.max(0, (event.clientX - bar.left) / bar.width));
    if (duration) video.current!.currentTime = share * duration;
    touch();
  };

  const restart = () => {
    const player = video.current!;
    player.currentTime = 0;
    player.play()?.catch(() => {});
    setDeclined(false);
    touch();
  };

  const goLive = () => {
    const player = video.current!;
    const { end } = playableRange(player);
    if (end) player.currentTime = Math.max(0, end - 3);
    player.play()?.catch(() => {});
  };

  const startFresh = () => {
    picked.current = null;
    setAttempt(0);
    setPaused(false);
    setMenu(null);
    setBrowsing(false);
    setDeclined(false);
  };

  /** `watched` marks the episode being left as finished (it ended, or only the credits remain). */
  const playEpisode = (target: Episode, watched: boolean) => {
    if (watched && duration) {
      saveProgress(progressId, duration, duration);
      finishedId.current = progressId;
    }
    startFresh();
    setEpisode(target);
    setMode((m) => (m === 'controls' ? m : 'peek'));
  };

  const ended = () => {
    if (live) return;
    if (nextEpisode) return playEpisode(nextEpisode, true);
    if (duration) saveProgress(progressId, duration, duration);
    finishedId.current = progressId;
    router.back();
  };

  const zap = (direction: 1 | -1) => {
    if (!live || !queue || queue.length < 2) return;
    const index = queue.findIndex((i) => i.id === item.id);
    const next = queue[(index + direction + queue.length) % queue.length];
    startFresh();
    setItem(next);
    addLatest(next);
    setMode((m) => (m === 'controls' ? m : 'peek'));
  };

  const retry = () => {
    setAttempt(0);
    setRun((r) => r + 1);
  };

  const openControls = (onBar = false) => {
    focusBar.current = onBar;
    setMode('controls');
    touch();
  };

  // The video waits while an episode is being chosen.
  const openEpisodes = () => {
    resumeAfterBrowsing.current = !video.current!.paused;
    video.current!.pause();
    setMenu(null);
    setBrowsing(true);
  };

  const closeEpisodes = () => {
    setBrowsing(false);
    if (resumeAfterBrowsing.current) video.current!.play()?.catch(() => {});
    touch();
    setTimeout(() => focusElement(root.current?.querySelector('[data-menu="episodes"]')), 30);
  };

  const toggleMenu = (next: Menu) => {
    const closing = menu === next;
    setMenu(closing ? null : next);
    if (!closing) setTimeout(() => focusDefault(root.current?.querySelector('[data-zone="picker"]') ?? null), 30);
  };

  /** Picks something from the open list, closes it and goes back to its button. */
  const pick = (apply: () => void) => {
    apply();
    const from = menu;
    setMenu(null);
    setTimeout(() => focusElement(root.current?.querySelector(`[data-menu="${from}"]`)), 30);
  };

  useKeys((key) => {
    if (picked.current !== null) {
      if (key === 'play' || key === 'playpause') {
        goToPicked();
        return video.current!.play()?.catch(() => {}), true;
      }
      if (key === 'forward' || key === 'rewind') return pickMoment(key === 'forward' ? 1 : -1), true;
    }
    if (key === 'play') return video.current!.play()?.catch(() => {}), true;
    if (key === 'pause') return video.current!.pause(), true;
    if (key === 'playpause') return togglePlay(), true;
    if (key === 'stop') return router.back(), true;
    if (key === 'forward') return skip(1), true;
    if (key === 'rewind') return skip(-1), true;
    if (key === 'channelUp') return zap(1), true;
    if (key === 'channelDown') return zap(-1), true;
    // In the side menu the arrows and OK work as usual; Back closes it.
    if (browsing) return key === 'back' ? (closeEpisodes(), true) : false;
    if (status === 'error') return false;

    if (mode === 'controls') {
      touch();
      if (key === 'back') {
        if (picked.current !== null) forgetPicked();
        else if (menu) setMenu(null);
        else setMode('hidden');
        return true;
      }
      // On the progress bar, left and right pick a moment; OK goes there.
      if ((key === 'left' || key === 'right') && (picked.current !== null || document.activeElement?.classList.contains('seekbar'))) {
        return pickMoment(key === 'right' ? 1 : -1), true;
      }
      if ((key === 'up' || key === 'down') && !menu && live) return zap(key === 'up' ? 1 : -1), true;
      return false;
    }

    if (offerNext && key === 'ok') return playEpisode(nextEpisode!, true), true;
    if (offerNext && key === 'back') return setDeclined(true), true;
    if (key === 'left' || key === 'right') {
      const direction = key === 'right' ? 1 : -1;
      if (live) return skip(direction), true;
      openControls(true);
      return pickMoment(direction), true;
    }
    if (key === 'ok') return openControls(), true;
    if (key === 'up' || key === 'down') {
      if (live) zap(key === 'up' ? 1 : -1);
      else openControls();
      return true;
    }
    return false;
  }, active);

  useNowPlaying(() => ({
    title: item.name,
    subtitle: episode ? t('episodeLine', { season: episode.season, episode: episode.number }) : '',
    live,
    paused: video.current?.paused ?? true,
    tracks: stream.current?.tracks(),
  }), active);

  const behind = Math.max(0, range.end - position);
  const shown = picked.current ?? position;
  const percent = (part: number) => `${Math.min(100, Math.max(0, part * 100))}%`;
  const share = live
    ? (range.end > range.start ? (position - range.start) / (range.end - range.start) : 1)
    : (duration ? shown / duration : 0);
  const favoriteNow = isFavorite(saved, item);
  const tracks = stream.current?.tracks();
  const hasAudio = (tracks?.audio.length ?? 0) > 1;
  const hasSubtitles = (tracks?.subtitles.length ?? 0) > 0;
  const subtitlesOff = !tracks?.subtitles.some((s) => s.active);

  const choice = (key: string, label: string, chosen: boolean, apply: () => void) => (
    <Focusable key={key} class={chosen ? 'chip chosen' : 'chip'} current={chosen} autoFocus={chosen} onClick={() => pick(apply)}>
      {label}
    </Focusable>
  );

  /** A round button with only a picture on it. Greyed out and skipped over when it can't be used. */
  const iconButton = (key: string, icon: ComponentChildren, onClick: (() => void) | null, extra: { menu?: Menu | 'episodes'; primary?: boolean } = {}) =>
    onClick ? (
      <Focusable key={key} class={extra.primary ? 'icon-button primary' : 'icon-button'} menu={extra.menu}
        autoFocus={extra.primary && !menu} onClick={onClick}>
        {icon}
      </Focusable>
    ) : (
      <div key={key} class="icon-button disabled">{icon}</div>
    );

  const timeline = (
    <>
      <span>{live ? (behind > 12 ? t('behind', { time: formatTime(behind) }) : `● ${t('liveTag')}`) : formatTime(shown)}</span>
      <div class="bar">
        <i style={{ width: percent(share) }} />
        {picked.current !== null && duration > 0 && (
          <>
            {/* Where the video still is, and where OK would take it. */}
            <b style={{ left: percent(position / duration) }} />
            <em style={{ left: percent(share) }}>{formatTime(shown)} · OK</em>
          </>
        )}
      </div>
      <span>{live ? t('liveTag') : formatTime(duration)}</span>
    </>
  );

  return (
    // Always dark, whatever the rest of the app is: nothing bright should surround the video.
    <div class={`player times-${data.timeSize}`} style={themeVariables(data.theme, 'dark')} ref={root} onClick={() => mode !== 'controls' && status !== 'error' && openControls()}>
      <style>{cueCss(data.subtitleStyle)}</style>
      <video
        ref={video}
        class="video"
        onPlaying={() => {
          clearTimeout(giveUp.current);
          setStatus('playing');
        }}
        onWaiting={() => setStatus('loading')}
        onPlay={() => setPaused(false)}
        onPause={() => setPaused(true)}
        onTimeUpdate={() => {
          // One last update can arrive while the player is closing, with the video already gone.
          if (video.current) placeCues(video.current, getData().subtitleStyle);
          setTick((tick) => tick + 1);
        }}
        onSeeked={() => setTick((tick) => tick + 1)}
        onEnded={ended}
        onLoadedMetadata={() => {
          if (live || resumed.current) return;
          resumed.current = true;
          const from = resumePosition(sourceData(), progressId);
          if (from) {
            video.current!.currentTime = from;
            toast(t('resumed', { time: formatTime(from) }));
          }
        }}
      />

      {status === 'loading' && <div class="center"><div class="spinner" /></div>}

      {status === 'error' && (
        <div class="center failed">
          <h2>{t('streamFailed')}</h2>
          <p>{t('maybeOffline', { name: item.name })}</p>
          <div class="actions" data-zone="error">
            <Focusable class="btn" autoFocus onClick={retry}>{t('tryAgain')}</Focusable>
            {live && queue && queue.length > 1 && <Focusable class="btn" onClick={() => zap(1)}>{t('nextChannel')}</Focusable>}
            {nextEpisode && <Focusable class="btn" onClick={() => playEpisode(nextEpisode, false)}>{t('nextEpisode')}</Focusable>}
            <Focusable class="btn" onClick={router.back}>{t('goBack')}</Focusable>
          </div>
        </div>
      )}

      {mode !== 'hidden' && status !== 'error' && (
        /* Out of sight behind the episode menu, which has no background of its own to cover it. */
        <div class={browsing ? 'osd covered' : 'osd'} onClick={(event: MouseEvent) => event.stopPropagation()} onMouseMove={touch}>
          <div class="osd-top">
            <h2>
              {episode ? item.name : (item.number ? `${item.number}  ${item.name}` : item.name)}
              {episode && <span class="se-tag"> {episodeTag(episode.season, episode.number)}</span>}
            </h2>
            {episode && <small>{t('episodeLine', { season: episode.season, episode: episode.number })} · {episodeTitle(episode.title)}</small>}
          </div>
          <div class="osd-bottom">
            {menu === 'skip' && (
              <div class="picker" data-zone="picker">
                <span>{t('skipBy')}</span>
                {SKIP_CHOICES.map((s) =>
                  choice(String(s), formatStep(s), s === step, () => setData({ ...getData(), skipSeconds: s })))}
              </div>
            )}
            {menu === 'audio' && tracks && (
              <div class="picker" data-zone="picker">
                <span>{t('audio')}</span>
                {tracks.audio.map((a) => choice(`a${a.id}`, a.name, a.active, () => tracks.setAudio(a.id)))}
              </div>
            )}
            {menu === 'subtitles' && tracks && (
              <div class="picker" data-zone="picker">
                <span>{t('subtitles')}</span>
                {choice('off', t('off'), subtitlesOff, () => tracks.setSubtitle(null))}
                {tracks.subtitles.map((s) => choice(`s${s.id}`, s.name, s.active, () => tracks.setSubtitle(s.id)))}
              </div>
            )}

            {/* Time runs left to right in every language. */}
            {!live && mode === 'controls' ? (
              <div dir="ltr" onBlurCapture={forgetPicked}>
                <Focusable class="timeline seekbar" onClick={seekTo}>
                  {timeline}
                </Focusable>
              </div>
            ) : (
              <div class="timeline" dir="ltr">{timeline}</div>
            )}

            {mode !== 'controls' ? (
              <p class="osd-hint">
                {hint && t('controlsHint', { step: formatStep(step) })}
                {hint && live && queue && queue.length > 1 ? ` · ${t('zapHint')}` : ''}
              </p>
            ) : live ? (
              <div class="controls" data-zone="controls" dir="ltr">
                <Focusable class="btn" onClick={() => skip(-1)}><BackwardIcon /> {formatStep(step)}</Focusable>
                <Focusable class="btn" autoFocus={!menu} onClick={togglePlay}>
                  {paused ? <><PlayIcon /> {t('play')}</> : <><PauseIcon /> {t('pause')}</>}
                </Focusable>
                <Focusable class="btn" onClick={() => skip(1)}>{formatStep(step)} <ForwardIcon /></Focusable>
                <Focusable class="btn" menu="skip" onClick={() => toggleMenu('skip')}>
                  {t('skipTimeIs', { step: formatStep(step) })}
                </Focusable>
                {hasAudio && <Focusable class="btn" menu="audio" onClick={() => toggleMenu('audio')}>{t('audio')}</Focusable>}
                {hasSubtitles && <Focusable class="btn" menu="subtitles" onClick={() => toggleMenu('subtitles')}>{t('subtitles')}</Focusable>}
                <Focusable class="btn icon-only" onClick={() => favorite(item, favoriteNow)}>
                  <HeartIcon filled={favoriteNow} />
                </Focusable>
                <Focusable class="btn" onClick={goLive}>{t('goLive')}</Focusable>
              </div>
            ) : (
              /* Always the same seven buttons; the ones that can't be used here are greyed out. */
              <div class="controls icons-only" data-zone="controls" dir="ltr">
                {iconButton('episodes', <EpisodesIcon />, episode && episodes ? openEpisodes : null, { menu: 'episodes' })}
                {iconButton('restart', <RestartIcon />, restart)}
                {iconButton('previous', <PreviousIcon />, previousEpisode ? () => playEpisode(previousEpisode, false) : null)}
                {iconButton('play', paused ? <PlayIcon /> : <PauseIcon />, togglePlay, { primary: true })}
                {iconButton('next', <NextIcon />, nextEpisode ? () => playEpisode(nextEpisode, nearEnd) : null)}
                {iconButton('subtitles', <SubtitlesIcon />, hasSubtitles ? () => toggleMenu('subtitles') : null, { menu: 'subtitles' })}
                {iconButton('audio', <AudioIcon />, hasAudio ? () => toggleMenu('audio') : null, { menu: 'audio' })}
              </div>
            )}
          </div>
        </div>
      )}

      {browsing && episode && episodes && (
        <EpisodePanel title={item.name} fallbackImage={item.image} episodes={episodes} current={episode} saved={saved}
          side={data.menuSide} background={data.menuBackground} video={video.current} onClose={closeEpisodes}
          onPick={(target) => {
            if (target.id === episode.id) return closeEpisodes();
            playEpisode(target, false);
            setTimeout(() => focusDefault(root.current?.querySelector('[data-zone="controls"]') ?? null), 60);
          }} />
      )}

      {offerNext && (
        <div class={mode === 'controls' ? 'next-offer raised' : 'next-offer'} onClick={(event: MouseEvent) => event.stopPropagation()}>
          {/* With the controls away, OK presses this, so it is drawn as selected. */}
          <Focusable class={mode === 'controls' ? 'btn' : 'btn ready'} onClick={() => playEpisode(nextEpisode!, true)}>
            {t('nextEpisode')} <NextIcon />
          </Focusable>
        </div>
      )}
    </div>
  );
}
