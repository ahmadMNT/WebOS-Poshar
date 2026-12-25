/** Live TV, Movies and Series: categories on the side, titles next to them. Live TV can also be a list with a preview. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { t, type Word } from '../i18n';
import { focusDefault, focusElement, focusedByPointer } from '../nav/focus';
import { useKeys } from '../nav/keys';
import { ORDERS, hasDates, inOrder, type Order } from '../order';
import { openItem, useRouter } from '../router';
import { ALL, FAVORITES, LATEST, isFavorite, itemsInCategory, sidebarCategories, togglePin, type CategoryEntry } from '../store/data';
import { getData, removeLatest, setData, sourceData, updateSourceData, useData } from '../store/store';
import type { Item, Kind } from '../types';
import { ChannelCard, PosterCard } from '../ui/Cards';
import { ChannelList } from '../ui/ChannelList';
import { Loading, Problem, activeLibrary, useAsync, useAutoFocus } from '../ui/common';
import { Focusable } from '../ui/Focusable';
import { CheckIcon, ClockIcon, HeartIcon, OrderIcon, PinIcon } from '../ui/icons';
import { cardLook, channelCells, posterCells } from '../ui/sizes';
import { toast } from '../ui/toast';
import { VirtualGrid } from '../ui/VirtualGrid';

const COUNT: Record<Kind, Word> = { live: 'countLive', movie: 'countMovie', series: 'countSeries' };
const LOADING: Record<Kind, Word> = { live: 'loadingLive', movie: 'loadingMovie', series: 'loadingSeries' };
const BUILT_IN: Record<string, Word> = { [ALL]: 'all', [FAVORITES]: 'favorites', [LATEST]: 'latest' };

const nameOf = (c: CategoryEntry) => (c.builtIn ? t(BUILT_IN[c.id]) : c.name);

export function Browse({ kind, active }: { kind: Kind; active: boolean }) {
  const router = useRouter();
  const app = useData();
  const saved = sourceData(app);
  const catalog = useAsync(() => activeLibrary().catalog(kind), [kind]);
  const [chosen, setChosen] = useState<string>(() => saved.pinned[kind][0] ?? ALL);
  const [focusRequest, setFocusRequest] = useState<{ key: string; at: number } | null>(null);
  const [titleRequest, setTitleRequest] = useState<{ key: string; at: number } | null>(null);
  const [ordering, setOrdering] = useState(false);
  const screen = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLDivElement>(null);
  const hover = useRef(0);
  /** The title that was opened, to come back to. */
  const opened = useRef<string | null>(null);
  useAutoFocus(screen, active, !!catalog.data);
  useEffect(() => () => clearTimeout(hover.current), []);

  // Latest moves what was played to its front, so the title may no longer be where it was left.
  useEffect(() => {
    if (!active || !opened.current) return;
    setTitleRequest({ key: opened.current, at: Date.now() });
    opened.current = null;
  }, [active]);

  const categories = useMemo(
    () => sidebarCategories(catalog.data?.categories ?? [], saved.pinned[kind]),
    [catalog.data, saved.pinned[kind]],
  );
  const counts = useMemo(() => {
    const map = new Map<string, number>();
    catalog.data?.items.forEach((i) => map.set(i.categoryId, (map.get(i.categoryId) ?? 0) + 1));
    return map;
  }, [catalog.data]);
  // Channels keep their numbers' order, and Latest is about what you opened last.
  const canOrder = kind !== 'live' && chosen !== LATEST;
  const dated = useMemo(() => hasDates(catalog.data?.items ?? []), [catalog.data]);
  const orders = ORDERS.filter((o) => dated || o === 'az' || o === 'za');
  const order = canOrder ? orders.find((o) => o === app.order[kind]) : undefined;
  const items = useMemo(
    () => inOrder(itemsInCategory(saved, kind, catalog.data?.items ?? [], chosen), order),
    [catalog.data, chosen, order, saved.favorites, saved.latest[kind]],
  );

  const closeOrders = () => {
    setOrdering(false);
    setTimeout(() => focusElement(screen.current?.querySelector('[data-menu="order"]')), 30);
  };
  /** Picking the order in use again goes back to the provider's own. */
  const pickOrder = (next: Order) => {
    setData({ ...getData(), order: { ...getData().order, [kind]: next === order ? undefined : next } });
    closeOrders();
  };
  useEffect(() => {
    if (!ordering) return;
    const timer = setTimeout(() => focusDefault(), 30);
    return () => clearTimeout(timer);
  }, [ordering]);
  useKeys((key) => key === 'back' && (closeOrders(), true), active && ordering);

  if (catalog.loading) return <Loading text={t(LOADING[kind])} />;
  if (catalog.error) {
    return <Problem message={catalog.error} onRetry={catalog.retry} onSettings={() => router.tab({ name: 'settings' })} />;
  }

  const countOf = (c: CategoryEntry) =>
    c.id === FAVORITES ? saved.favorites.filter((f) => f.kind === kind).length
    : c.id === LATEST ? saved.latest[kind].length
    : c.id === ALL ? catalog.data!.items.length
    : (counts.get(c.id) ?? 0);

  const choose = (id: string) => {
    clearTimeout(hover.current);
    setChosen(id);
  };

  const pin = (category: CategoryEntry) => {
    updateSourceData((s) => togglePin(s, kind, category.id));
    toast(t(category.pinned ? 'unpinned' : 'pinned', { name: category.name }));
    setFocusRequest({ key: category.id, at: Date.now() });
  };

  const current = categories.find((c) => c.id === chosen) ?? categories[0];

  const open = (item: Item) => {
    clearTimeout(hover.current);
    opened.current = item.id;
    openItem(router, item, kind === 'live' ? items : undefined);
  };

  const remove = (item: Item) => {
    const index = items.findIndex((i) => i.id === item.id);
    const neighbour = items[index + 1] ?? items[index - 1];
    removeLatest(item);
    toast(t('removedLatest', { name: item.name }));
    // Keep the focus where the removed card was.
    if (neighbour) setTitleRequest({ key: neighbour.id, at: Date.now() });
    else setTimeout(() => focusDefault(screen.current), 60);
  };
  const removable = chosen === LATEST;
  const asList = kind === 'live' && app.channelLayout === 'list';
  const categoryName = (item: Item) => categories.find((c) => c.id === item.categoryId)?.name ?? '';

  return (
    <div ref={screen}>
      <div class="sidebar">
        <VirtualGrid
          zone="categories"
          items={categories}
          keyOf={(c) => c.id}
          columns={1}
          cellWidth={360}
          cellHeight={70}
          gapY={10}
          rows={11}
          focusRequest={focusRequest}
          render={(c) => (
            <Focusable
              class={c.id === chosen ? 'category chosen' : 'category'}
              current={c.id === chosen}
              onFocus={() => {
                clearTimeout(hover.current);
                // The remote previews a category as it moves; the pointer only picks one by clicking.
                if (!focusedByPointer()) hover.current = window.setTimeout(() => choose(c.id), 350);
              }}
              onClick={() => {
                choose(c.id);
                setTimeout(() => focusDefault(main.current), 60);
              }}
              onHold={c.builtIn ? undefined : () => pin(c)}
            >
              {c.id === FAVORITES && <HeartIcon />}
              {c.id === LATEST && <ClockIcon />}
              {c.pinned && <PinIcon />}
              <span>{nameOf(c)}</span>
              <small>{countOf(c)}</small>
            </Focusable>
          )}
        />
      </div>

      <div class={asList ? 'main as-list' : 'main'} ref={main}>
        <div class="main-head">
          <h2>{nameOf(current)}</h2>
          <small>{t(COUNT[kind], { n: items.length })}</small>
          {!current.builtIn && (
            <Focusable class={current.pinned ? 'chip icon-only chosen' : 'chip icon-only'} onClick={() => pin(current)}>
              <PinIcon filled={current.pinned} />
            </Focusable>
          )}
          {canOrder && (
            <Focusable class={order ? 'chip order chosen' : 'chip order'} menu="order" onClick={() => setOrdering(true)}>
              <OrderIcon />
              {t(order ?? 'order')}
            </Focusable>
          )}
          {!asList && <span class="head-hint">{t(removable ? 'latestHint' : 'holdHint')}</span>}
        </div>

        {items.length === 0 ? (
          <p class="empty">
            {t(chosen === FAVORITES ? 'noFavorites' : chosen === LATEST ? 'noLatest' : 'emptyCategory')}
          </p>
        ) : asList ? (
          <ChannelList key={chosen} items={items} itemSize={app.itemSize} titleSize={app.titleSize} saved={saved} active={active} categoryName={categoryName}
            focusRequest={titleRequest} onOpen={open} onRemove={removable ? remove : undefined} />
        ) : kind === 'live' ? (
          <VirtualGrid
            key={chosen}
            zone="titles"
            items={items}
            keyOf={(i) => i.id}
            {...channelCells(app.itemSize)}
            height={824}
            focusRequest={titleRequest}
            render={(item, index) => (
              <ChannelCard item={item} isFavorite={isFavorite(saved, item)} autoFocus={index === 0}
                onRemove={removable ? () => remove(item) : undefined} onOpen={() => open(item)} />
            )}
          />
        ) : (
          <VirtualGrid
            // A new order starts from the top.
            key={`${chosen} ${order}`}
            zone="titles"
            items={items}
            keyOf={(i) => i.id}
            {...posterCells(app.itemSize, cardLook(app))}
            height={824}
            focusRequest={titleRequest}
            render={(item, index) => (
              <PosterCard item={item} isFavorite={isFavorite(saved, item)} autoFocus={index === 0}
                onRemove={removable ? () => remove(item) : undefined} onOpen={() => open(item)} />
            )}
          />
        )}
      </div>

      {ordering && (
        <div class="dialog" data-modal onClick={closeOrders}>
          <div class="order-menu" data-zone="orders" onClick={(event: MouseEvent) => event.stopPropagation()}>
            <h2>{t('order')}</h2>
            {orders.map((o, index) => (
              <Focusable key={o} class={o === order ? 'chip chosen' : 'chip'} autoFocus={order ? o === order : index === 0} onClick={() => pickOrder(o)}>
                <span>{t(o)}</span>
                {o === order && <CheckIcon />}
              </Focusable>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
