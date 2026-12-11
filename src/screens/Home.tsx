/** The highlighted title on top; below it what you opened last and the newest of each category. */
import { useMemo, useRef, useState } from 'preact/hooks';
import { t } from '../i18n';
import { focusedByPointer } from '../nav/focus';
import { openItem, useRouter } from '../router';
import { isFavorite, resumePosition, seriesResume } from '../store/data';
import { buildHomeRows, type HomeCatalogs, type HomeRow } from '../store/home';
import { addLatest, sourceData, useData } from '../store/store';
import type { Item } from '../types';
import { Picture, favorite } from '../ui/Cards';
import { Backdrop, Info, Loading, Problem, activeLibrary, useAsync, useAutoFocus, useDetails } from '../ui/common';
import { toast } from '../ui/toast';
import { Focusable } from '../ui/Focusable';
import { HeartIcon } from '../ui/icons';
import { Shelf } from '../ui/Shelf';

const ROW_HEIGHT = 248;

/** Movies and series; channels only when the playlist has nothing else. */
async function loadCatalogs(): Promise<HomeCatalogs> {
  const library = activeLibrary();
  const [movie, series] = await Promise.all(
    (['movie', 'series'] as const).map((kind) => library.catalog(kind).catch(() => undefined)),
  );
  if (movie?.items.length || series?.items.length) return { movie, series };
  return { live: await library.catalog('live') };
}

function rowTitle(row: HomeRow): string {
  if (row.type === 'recent') return t('recentlyOpened');
  if (row.kind === 'live') return `${row.name} · ${t('liveTv')}`;
  return `${t('latestIn', { name: row.name! })} · ${t(row.kind === 'movie' ? 'movies' : 'series')}`;
}

export function Home({ active }: { active: boolean }) {
  const router = useRouter();
  const saved = sourceData(useData());
  const catalogs = useAsync(loadCatalogs, []);
  const [highlighted, setHighlighted] = useState<Item>();
  const [rowId, setRowId] = useState<string>();
  const screen = useRef<HTMLDivElement>(null);
  const wheeled = useRef(0);
  const resuming = useRef(false);
  const onScreen = useRef(active);
  onScreen.current = active;
  useAutoFocus(screen, active, !!catalogs.data);

  const rows = useMemo(
    () => (catalogs.data ? buildHomeRows(catalogs.data, saved) : []),
    [catalogs.data, saved.recent, saved.latest, saved.pinned],
  );
  const shown = highlighted ?? rows[0]?.items[0];
  const details = useDetails(shown);
  const current = Math.max(0, rows.findIndex((r) => r.id === rowId));

  if (catalogs.loading) return <Loading text={t('loadingPlaylist')} />;
  if (catalogs.error) {
    return <Problem message={catalogs.error} onRetry={catalogs.retry} onSettings={() => router.tab({ name: 'settings' })} />;
  }
  if (!shown) {
    return <Problem message={t('emptyPlaylist')} onRetry={catalogs.retry} onSettings={() => router.tab({ name: 'settings' })} />;
  }

  // Moving the pointer never scrolls, so the Magic Remote's wheel does it instead.
  const wheel = (event: WheelEvent) => {
    if (Date.now() - wheeled.current < 200 || !event.deltaY) return;
    wheeled.current = Date.now();
    const next = rows[current + (event.deltaY > 0 ? 1 : -1)];
    if (next) setRowId(next.id);
  };

  const channelsOf = (items: Item[]) => items.filter((i) => i.kind === 'live');
  const started =
    shown.kind === 'series' ? !!saved.lastEpisode[shown.id]
    : shown.kind === 'movie' && resumePosition(saved, shown.id) > 0;
  /** Goes straight to the episode you were watching, like Resume on the series page. */
  const resumeSeries = async (series: Item) => {
    if (resuming.current) return;
    resuming.current = true;
    const slow = setTimeout(() => toast(t('loadingEpisodes')), 400);
    try {
      const episodes = (await activeLibrary().details(series)).episodes ?? [];
      // The viewer may have moved on while the episode list was loading.
      if (!onScreen.current) return;
      const left = seriesResume(sourceData(), series.id, episodes);
      if (!left) return openItem(router, series);
      addLatest(series);
      router.push({ name: 'player', item: series, episode: left.episode, episodes });
    } catch {
      // The series page shows the error and offers to try again.
      if (onScreen.current) openItem(router, series);
    } finally {
      clearTimeout(slow);
      resuming.current = false;
    }
  };

  const watch = () => {
    if (shown.kind === 'series' && started) return resumeSeries(shown);
    if (shown.kind === 'series' || !shown.url) return openItem(router, shown);
    addLatest(shown);
    router.push({ name: 'player', item: shown, queue: shown.kind === 'live' ? channelsOf(rows[current].items) : undefined });
  };

  return (
    <div ref={screen}>
      <Backdrop item={shown} details={details} />
      <div class="home-hero">
        <Info item={shown} details={details} small />
        {/* Coming back up to the buttons scrolls the rows back to the top. */}
        <div class="actions" data-zone="actions" onFocusCapture={() => !focusedByPointer() && setRowId(undefined)}>
          <Focusable class="btn" onClick={watch} autoFocus>{t(started ? 'resume' : 'watchNow')}</Focusable>
          {shown.kind !== 'live' && <Focusable class="btn" onClick={() => openItem(router, shown)}>{t('details')}</Focusable>}
          <Focusable class="btn icon-only" onClick={() => favorite(shown, isFavorite(saved, shown))}>
            <HeartIcon filled={isFavorite(saved, shown)} />
          </Focusable>
        </div>
      </div>

      <div class="home-rows" onWheel={wheel}>
        <div class="home-rows-inner" style={{ transform: `translateY(${-current * ROW_HEIGHT}px)` }}>
          {rows.map((row, index) =>
            // Only the rows around the screen are drawn: a playlist can have hundreds of categories.
            index < current - 1 || index > current + 2 ? null : (
              <div key={row.id} class={index < current ? 'home-row gone' : 'home-row'}
                style={{ top: `${index * ROW_HEIGHT}px` }}
                onFocusCapture={() => !focusedByPointer() && setRowId(row.id)}>
                <div class="label">{rowTitle(row)}</div>
                <Shelf
                  zone={`row-${row.id}`}
                  items={row.items}
                  keyOf={(item) => `${item.kind}:${item.id}`}
                  cellWidth={270}
                  cellHeight={164}
                  gap={26}
                  visible={6}
                  render={(item) => (
                    <Focusable class="card wide" onFocus={() => setHighlighted(item)}
                      onClick={() => openItem(router, item, channelsOf(row.items))}
                      onHold={() => favorite(item, isFavorite(saved, item))}>
                      <Picture src={item.backdrop ?? item.image} name={item.name} contain={item.kind === 'live'} />
                      <span class="card-name">{item.name}</span>
                      {isFavorite(saved, item) && <span class="heart on"><HeartIcon /></span>}
                    </Focusable>
                  )}
                />
              </div>
            ),
          )}
        </div>
      </div>
    </div>
  );
}
