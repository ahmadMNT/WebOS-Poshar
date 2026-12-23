/** Side menu in the player: pick a season, then an episode. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { t, episodeTitle } from '../i18n';
import { useImage } from '../platform/imageCache';
import type { SourceData } from '../store/data';
import type { Episode } from '../types';
import { Picture } from './Cards';
import { Focusable } from './Focusable';
import { VirtualGrid } from './VirtualGrid';

interface Props {
  title: string;
  /** The series poster, for episodes without a picture of their own. */
  fallbackImage?: string;
  episodes: Episode[];
  current: Episode;
  saved: SourceData;
  onPick: (episode: Episode) => void;
  onClose: () => void;
  /** Which edge of the screen it slides in from. */
  side: 'right' | 'left';
  /** What covers the whole player behind the list. */
  background: 'shadow' | 'blur';
  video: HTMLVideoElement | null;
}

/**
 * A blurred copy of the paused picture. Some TVs won't hand the video's picture to the app;
 * the episode's artwork underneath then shows, blurred, instead.
 */
function Blur({ video, artwork }: { video: HTMLVideoElement | null; artwork?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const image = useImage(artwork);
  useEffect(() => {
    try {
      // A small copy is enough for something that is going to be blurred.
      canvas.current!.getContext('2d')!.drawImage(video!, 0, 0, 192, 108);
    } catch {
      // Nothing drawn: the artwork stays visible.
    }
  }, []);
  return (
    <>
      {image && <div class="blur-art" style={{ backgroundImage: `url("${image.replace(/"/g, '%22')}")` }} />}
      <canvas ref={canvas} class="blur-frame" width={192} height={108} />
      <div class="blur-tint" />
    </>
  );
}

export function EpisodePanel(props: Props) {
  const { title, fallbackImage, episodes, current, saved, onPick, onClose, side, background, video } = props;
  const [season, setSeason] = useState(current.season);
  const [openedAt] = useState(() => Date.now());
  const seasons = episodes.map((e) => e.season).filter((s, i, all) => all.indexOf(s) === i);

  return (
    // This layer covers the whole player; clicking it closes the menu.
    // data-modal keeps the remote's focus inside the menu while it is open.
    <div class={`episode-layer ${side} ${background}`} data-modal
      onClick={(event: MouseEvent) => {
        event.stopPropagation();
        onClose();
      }}>
    {background === 'blur' && <Blur video={video} artwork={current.image ?? fallbackImage} />}
    <div class="episode-panel" onClick={(event: MouseEvent) => event.stopPropagation()}>
      <h2>{title}</h2>
      <div class="panel-seasons" data-zone="panel-seasons">
        {seasons.map((s) => (
          <Focusable key={s} class={s === season ? 'chip chosen' : 'chip'} current={s === season} onClick={() => setSeason(s)}>
            {t('season', { n: s })}
          </Focusable>
        ))}
      </div>
      <VirtualGrid
        key={season}
        zone="panel-episodes"
        items={episodes.filter((e) => e.season === season)}
        keyOf={(e) => e.id}
        columns={1}
        cellWidth={580}
        cellHeight={128}
        gapY={14}
        rows={6}
        // Opens with the episode that is playing in view and selected.
        focusRequest={season === current.season ? { key: current.id, at: openedAt } : null}
        render={(episode) => {
          const progress = saved.progress[episode.id];
          const playing = episode.id === current.id;
          return (
            <Focusable class={playing ? 'episode-row chosen' : 'episode-row'} current={playing} autoFocus={playing}
              onClick={() => onPick(episode)}>
              <div class="episode-image">
                <Picture src={episode.image ?? fallbackImage} name={title} />
                {progress && progress.duration > 0 && (
                  <div class="progress"><i style={{ width: `${Math.min(100, (progress.position / progress.duration) * 100)}%` }} /></div>
                )}
              </div>
              <b>{episode.number}</b>
              <span>{episodeTitle(episode.title)}</span>
              {playing && <small>▶</small>}
            </Focusable>
          );
        }}
      />
    </div>
    </div>
  );
}
