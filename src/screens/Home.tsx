/** The highlighted title on top; below it what you opened last and the newest of each category. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { t } from '../i18n';
import { focusDefault, focusElement, focusedByPointer } from '../nav/focus';
import { openItem, useRouter } from '../router';
import { episodeOpened, isFavorite, resumePosition, seriesResume } from '../store/data';
import { buildHomeRows, type HomeCatalogs, type HomeRow } from '../store/home';
import { addLatest, removeLatest, sourceData, useData } from '../store/store';
import type { Item } from '../types';
import { Corner, Picture, favorite } from '../ui/Cards';
import { Backdrop, Info, Loading, Problem, activeLibrary, useAsync, useAutoFocus, useDetails } from '../ui/common';
import { toast } from '../ui/toast';
import { Focusable } from '../ui/Focusable';
import { HeartIcon } from '../ui/icons';
import { Shelf } from '../ui/Shelf';
import { homeCards } from '../ui/sizes';

/** The row's name above the cards, and the space below them. */
const ROW_EXTRA = 84;
const keyOf = (item: Item) => `${item.kind}:${item.id}`;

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
  const app = useData();
  const saved = sourceData(app);
  const catalogs = useAsync(loadCatalogs, []);
  const [highlighted, setHighlighted] = useState<Item>();
  const [rowId, setRowId] = useState<string>();
  const screen = useRef<HTMLDivElement>(null);
  const resuming = useRef(false);
  const onScreen = useRef(active);
  onScreen.current = active;
  useAutoFocus(screen, active, !!catalogs.data);

  const rows = useMemo(
    () => (catalogs.data ? buildHomeRows(catalogs.data, saved, app.homeRecent) : []),
    [catalogs.data, saved.recent, saved.latest, saved.pinned, app.homeRecent],
  );
  // The id of the newest episode of each favorite series on Home, found one by one in the background.
  const [lasts, setLasts] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!app.newBanner) return;
    const wanted = saved.favorites.filter(
      (f) => f.kind === 'series' && !(f.id in lasts) && rows.some((r) => r.type === 'category' && r.items.some((i) => i.id === f.id)),
    );
    if (!wanted.length) return;
    let stopped = false;
    (async () => {
      for (const series of wanted) {
        let last = '';
        try {
          const episodes = (await activeLibrary().details(series)).episodes ?? [];
          last = episodes.length ? episodes[episodes.length - 1].id : '';
        } catch {
          // Without the episodes there is nothing to compare; no banner.
        }
        if (stopped) return;
        setLasts((known) => ({ ...known, [series.id]: last }));
      }
    })();
    return () => {
      stopped = true;
    };
  }, [rows, saved.favorites, app.newBanner]);
  const isNew = (item: Item) =>
    app.newBanner && item.kind === 'series' && isFavorite(saved, item) && !!lasts[item.id] && !episodeOpened(saved, item.id, lasts[item.id]);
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

  const cards = homeCards(app.itemSize);
  const rowHeight = cards.cellHeight + ROW_EXTRA;

  const removeRecent = (item: Item, row: HomeRow) => {
    const index = row.items.findIndex((i) => keyOf(i) === keyOf(item));
    const neighbour = row.items[index + 1] ?? row.items[index - 1];
    removeLatest(item);
    toast(t('removedLatest', { name: item.name }));
    // Keep the focus where the removed card was.
    if (!neighbour) {
      setHighlighted(undefined);
      setRowId(undefined);
    }
    setTimeout(() => {
      const cells = Array.from(screen.current?.querySelectorAll<HTMLElement>('[data-zone="row-recent"] [data-key]') ?? []);
      const cell = neighbour && cells.find((c) => c.dataset.key === keyOf(neighbour));
      if (cell) focusElement(cell.querySelector('.f'));
      else focusDefault(screen.current);
    }, 60);
  };

  return (
    // The pointer picks things here by clicking: hovering would keep changing the title on top.
    <div ref={screen} data-no-hover>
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

      <div class="home-rows">
        <div class="home-rows-inner" style={{ transform: `translateY(${-current * rowHeight}px)` }}>
          {rows.map((row, index) =>
            // Only the rows around the screen are drawn: a playlist can have hundreds of categories.
            index < current - 1 || index > current + 2 ? null : (
              <div key={row.id} class={index < current ? 'home-row gone' : 'home-row'}
                style={{ top: `${index * rowHeight}px` }}
                onFocusCapture={() => !focusedByPointer() && setRowId(row.id)}>
                <div class="label">{rowTitle(row)}</div>
                <Shelf
                  zone={`row-${row.id}`}
                  items={row.items}
                  keyOf={keyOf}
                  {...cards}
                  render={(item) => (
                    <Focusable class="card wide" onFocus={() => setHighlighted(item)}
                      onClick={() => openItem(router, item, channelsOf(row.items))}
                      onHold={() => (row.type === 'recent' ? removeRecent(item, row) : favorite(item, isFavorite(saved, item)))}>
                      <Picture src={item.backdrop ?? item.image} name={item.name} contain={item.kind === 'live'} />
                      <span class="card-name">{item.name}</span>
                      {row.type === 'recent'
                        ? <Corner item={item} isFavorite={isFavorite(saved, item)} onRemove={() => removeRecent(item, row)} />
                        : isFavorite(saved, item) && <span class="heart on"><HeartIcon /></span>}
                      {row.type === 'category' && isNew(item) && <span class="ribbon">{t('newLabel')}</span>}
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
