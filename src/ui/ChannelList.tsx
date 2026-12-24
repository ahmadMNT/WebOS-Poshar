/**
 * Live TV as a list: channels with what is on now, and next to them a preview of the selected
 * channel with its program guide.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { t } from '../i18n';
import { attemptsFor } from '../player/attempts';
import { startStream } from '../player/engine';
import type { TextSize } from '../player/subtitleStyle';
import { nowSeconds, onAir } from '../sources/guide';
import { isFavorite, type SourceData } from '../store/data';
import { getData } from '../store/store';
import type { Item, Program } from '../types';
import { Corner, Picture, favorite } from './Cards';
import { activeLibrary } from './common';
import { Focusable } from './Focusable';
import { channelRows } from './sizes';
import { VirtualGrid } from './VirtualGrid';

/** Rows only passed on the way to another one don't ask the provider for anything. */
const GUIDE_AFTER = 400;
/** The preview starts once the selection has rested this long. */
const PREVIEW_AFTER = 1000;

function useGuide(item: Item, now: number): { loading: boolean; current?: Program; next: Program[] } {
  const [found, setFound] = useState<{ id: string; programs: Program[] }>();
  const programs = found?.id === item.id ? found.programs : undefined;
  const over = !!programs?.length && programs[programs.length - 1].end <= now;
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      activeLibrary().guide(item).then((list) => !cancelled && setFound({ id: item.id, programs: list }));
    }, GUIDE_AFTER);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [item.id, over]);
  return { loading: !programs, ...onAir(programs ?? [], now) };
}

const clock = (seconds: number) => {
  const time = new Date(seconds * 1000);
  const two = (n: number) => (n < 10 ? `0${n}` : String(n));
  return `${two(time.getHours())}:${two(time.getMinutes())}`;
};

const shareOf = (program: Program, now: number) => Math.min(1, Math.max(0, (now - program.start) / (program.end - program.start)));

function ChannelRow({ item, now, starred, autoFocus, onFocus, onOpen, onRemove }: {
  item: Item; now: number; starred: boolean; autoFocus: boolean; onFocus: () => void; onOpen: () => void; onRemove?: () => void;
}) {
  const { current } = useGuide(item, now);
  return (
    <Focusable class="channel-row" autoFocus={autoFocus} onFocus={onFocus} onClick={onOpen}
      onHold={onRemove ?? (() => favorite(item, starred))}>
      <div class="channel-round"><Picture src={item.image} name={item.name} contain /></div>
      <div class="channel-text">
        <span>{item.name}</span>
        {current && <small>{current.title}</small>}
      </div>
      <Corner item={item} isFavorite={starred} onRemove={onRemove} />
    </Focusable>
  );
}

/** The channel itself, without sound. It lets go of the stream before the full-screen player needs it. */
function PreviewVideo({ item }: { item: Item }) {
  const video = useRef<HTMLVideoElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const next = attemptsFor(item.url!, item.altUrl)[attempt];
    if (!next) return;
    let stop: (() => void) | undefined;
    const timer = setTimeout(() => {
      video.current!.muted = true;
      stop = startStream(video.current!, next, true, () => setAttempt(attempt + 1), () => {}, () => getData().subtitleStyle).stop;
    }, attempt ? 0 : PREVIEW_AFTER);
    return () => {
      clearTimeout(timer);
      stop?.();
    };
  }, [attempt]);
  return <video ref={video} class={playing ? 'playing' : ''} onPlaying={() => setPlaying(true)} />;
}

function Preview({ item, group, now, starred, playing, onOpen, removable }: {
  item: Item; group: string; now: number; starred: boolean; playing: boolean; onOpen: () => void; removable: boolean;
}) {
  const { loading, current, next } = useGuide(item, now);
  const share = current ? shareOf(current, now) : 0;
  return (
    <div class="preview">
      <div class="preview-screen" onClick={onOpen}>
        <div class="preview-logo"><Picture src={item.image} name={item.name} contain /></div>
        {playing && item.url && <PreviewVideo key={item.id} item={item} />}
        <div class="preview-shade" />
        <div class="preview-top"><b>{t('nowLive')}</b><i>{group}</i></div>
        <div class="preview-bottom">
          {current && <small>{item.name}</small>}
          <h2>{current?.title ?? item.name}</h2>
          {current && (
            <>
              <p dir="ltr">{clock(current.start)} — {clock(current.end)}</p>
              <div class="preview-bar" dir="ltr"><i style={{ width: `${share * 100}%` }} /></div>
            </>
          )}
        </div>
      </div>

      <div class="preview-info">
        <div>
          <small>{t('channelIn', { name: group })}</small>
          <h2>{item.name}</h2>
          <p>★ {t(removable ? 'latestHint' : starred ? 'holdUnfavorite' : 'holdFavorite')}</p>
        </div>
        {current && (
          <>
            <div class="preview-number"><b>{Math.floor(share * 100)}%</b><small>{t('progressShare')}</small></div>
            <div class="preview-number">
              <b>{t('minutesLeft', { n: Math.ceil((current.end - now) / 60) })}</b><small>{t('remaining')}</small>
            </div>
          </>
        )}
      </div>

      <h3>{t('upNext')}</h3>
      {next.slice(0, 3).map((program) => (
        <div class="preview-next" key={program.start}><b>{clock(program.start)}</b><span>{program.title}</span></div>
      ))}
      {!loading && !next.length && <p class="preview-none">{t('noGuide')}</p>}
    </div>
  );
}

export function ChannelList({ items, itemSize, titleSize, saved, active, categoryName, focusRequest, onOpen, onRemove }: {
  items: Item[];
  itemSize: TextSize;
  titleSize: TextSize;
  saved: SourceData;
  /** False while another screen covers this one: the preview must not keep the stream. */
  active: boolean;
  categoryName: (item: Item) => string;
  focusRequest: { key: string; at: number } | null;
  onOpen: (item: Item) => void;
  onRemove?: (item: Item) => void;
}) {
  const [selectedId, setSelectedId] = useState<string>();
  const [now, setNow] = useState(nowSeconds);
  useEffect(() => {
    if (!active) return;
    setNow(nowSeconds());
    const timer = setInterval(() => setNow(nowSeconds()), 20000);
    return () => clearInterval(timer);
  }, [active]);
  const selected = items.find((i) => i.id === selectedId);
  const shown = selected ?? items[0];

  return (
    <>
      <VirtualGrid
        zone="titles"
        items={items}
        keyOf={(i) => i.id}
        {...channelRows(itemSize, titleSize)}
        height={824}
        focusRequest={focusRequest}
        render={(item, index) => (
          <ChannelRow item={item} now={now} starred={isFavorite(saved, item)} autoFocus={index === 0}
            onFocus={() => setSelectedId(item.id)} onOpen={() => onOpen(item)}
            onRemove={onRemove ? () => onRemove(item) : undefined} />
        )}
      />
      {/* Only a channel you moved onto plays: browsing the categories opens no streams. */}
      <Preview item={shown} group={categoryName(shown)} now={now} starred={isFavorite(saved, shown)}
        playing={active && !!selected} onOpen={() => onOpen(shown)} removable={!!onRemove} />
    </>
  );
}
