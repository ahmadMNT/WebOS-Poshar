/** One movie or series: description, favorite button and, for series, the episodes. */
import { useRef, useState } from 'preact/hooks';
import { t } from '../i18n';
import { useRouter } from '../router';
import { isFavorite, resumePosition, seriesResume } from '../store/data';
import { sourceData, useData } from '../store/store';
import type { Episode, Item } from '../types';
import { formatTime } from '../player/time';
import { Picture, favorite } from '../ui/Cards';
import { Backdrop, Info, activeLibrary, useAsync, useAutoFocus } from '../ui/common';
import { Focusable } from '../ui/Focusable';
import { HeartIcon } from '../ui/icons';
import { VirtualGrid } from '../ui/VirtualGrid';

export function Details({ item, active }: { item: Item; active: boolean }) {
  const router = useRouter();
  const saved = sourceData(useData());
  const details = useAsync(() => activeLibrary().details(item), [item.id]);
  const [chosenSeason, setSeason] = useState<number>();
  const screen = useRef<HTMLDivElement>(null);
  const series = item.kind === 'series';
  useAutoFocus(screen, active, !series || !details.loading);

  const episodes = details.data?.episodes ?? [];
  const seasons = episodes.map((e) => e.season).filter((s, i, all) => all.indexOf(s) === i);
  const left = series ? seriesResume(saved, item.id, episodes) : null;
  const next = left?.episode ?? episodes[0];
  const season = chosenSeason ?? next?.season ?? 1;
  const resume = resumePosition(saved, item.id);

  const playEpisode = (episode: Episode) => router.push({ name: 'player', item, episode, episodes });
  const favoriteNow = isFavorite(saved, item);

  return (
    <div ref={screen}>
      <Backdrop item={item} details={details.data} />
      <div class="details-hero">
        {/* A series makes room for two rows of episodes below. */}
        <Info item={item} details={details.data} small={series} />
        <div class="actions" data-zone="actions">
          {!series && (
            <Focusable class="btn" autoFocus onClick={() => router.push({ name: 'player', item })}>
              {resume ? t('resumeAt', { time: formatTime(resume) }) : t('watchNow')}
            </Focusable>
          )}
          {series && next && (
            <Focusable class="btn" autoFocus onClick={() => playEpisode(next)}>
              {t(left ? 'resumeEpisode' : 'playEpisode', { season: next.season, episode: next.number })}
              {left && left.position ? ` · ${formatTime(left.position)}` : ''}
            </Focusable>
          )}
          <Focusable class="btn icon-only" autoFocus={series && !next} onClick={() => favorite(item, favoriteNow)}>
            <HeartIcon filled={favoriteNow} />
          </Focusable>
        </div>
      </div>

      {series && (
        <div class="episodes">
          {details.loading ? <p class="empty">{t('loadingEpisodes')}</p>
          : details.error ? (
            <div class="actions"><Focusable class="btn" onClick={details.retry}>{t('episodesFailed')}</Focusable></div>
          ) : !episodes.length ? <p class="empty">{t('noEpisodes')}</p>
          : (
            <>
              <div class="seasons" data-zone="seasons">
                {seasons.map((s) => (
                  <Focusable key={s} class={s === season ? 'chip chosen' : 'chip'} current={s === season} onClick={() => setSeason(s)}>
                    {t('season', { n: s })}
                  </Focusable>
                ))}
              </div>
              <VirtualGrid
                key={season}
                zone="episodes"
                items={episodes.filter((e) => e.season === season)}
                keyOf={(e) => e.id}
                columns={5}
                cellWidth={324}
                cellHeight={184}
                rows={2}
                height={392}
                render={(episode) => {
                  const p = saved.progress[episode.id];
                  return (
                    <Focusable class="card wide" onClick={() => playEpisode(episode)}>
                      <Picture src={episode.image ?? item.image} name={item.name} />
                      <span class="card-name"><span>{episode.number}. {episode.title}</span></span>
                      {p && p.duration > 0 && (
                        <div class="progress"><i style={{ width: `${Math.min(100, (p.position / p.duration) * 100)}%` }} /></div>
                      )}
                    </Focusable>
                  );
                }}
              />
            </>
          )}
        </div>
      )}
    </div>
  );
}
