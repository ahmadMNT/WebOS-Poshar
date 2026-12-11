import { useEffect, useState } from 'preact/hooks';
import { t } from '../i18n';
import { focusDefault } from '../nav/focus';
import { useImage } from '../platform/imageCache';
import { libraryFor } from '../sources/library';
import { activeSource } from '../store/store';
import type { Details, Item } from '../types';
import { Focusable } from './Focusable';

export function useAsync<T>(load: () => Promise<T>, deps: unknown[]) {
  const [state, setState] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: true });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setState({ loading: true });
    load().then(
      (data) => !cancelled && setState({ data, loading: false }),
      (error) => !cancelled && setState({ error: error?.message ?? String(error), loading: false }),
    );
    return () => {
      cancelled = true;
    };
  }, [...deps, attempt]);
  return { ...state, retry: () => setAttempt((a) => a + 1) };
}

export const activeLibrary = () => libraryFor(activeSource()!);

/** Extra information for the highlighted title, fetched only once the focus rests on it. */
export function useDetails(item: Item | undefined, delay = 500): Details | undefined {
  const [found, setFound] = useState<{ item: Item; details: Details }>();
  useEffect(() => {
    if (!item || item.kind === 'live') return;
    let cancelled = false;
    const timer = setTimeout(() => {
      activeLibrary()
        .details(item)
        .then((details) => !cancelled && setFound({ item, details }))
        .catch(() => {});
    }, delay);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [item?.id, item?.kind]);
  return found && found.item.id === item?.id && found.item.kind === item?.kind ? found.details : undefined;
}

/** Moves focus into a screen once its content exists, unless something there already has it. */
export function useAutoFocus(ref: { current: HTMLElement | null }, active: boolean, ready: boolean) {
  useEffect(() => {
    if (!active || !ready) return;
    const timer = setTimeout(() => {
      const focused = document.activeElement;
      if (!focused || !ref.current?.contains(focused)) focusDefault(ref.current);
    }, 30);
    return () => clearTimeout(timer);
  }, [active, ready]);
}

export function Loading({ text = t('loading') }: { text?: string }) {
  return (
    <div class="center">
      <div class="spinner" />
      <p>{text}</p>
    </div>
  );
}

export function Problem({ message, onRetry, onSettings }: { message: string; onRetry: () => void; onSettings?: () => void }) {
  return (
    <div class="center">
      <h2>{t('somethingWrong')}</h2>
      <p>{message}</p>
      <div class="actions">
        <Focusable class="btn" onClick={onRetry} autoFocus>{t('tryAgain')}</Focusable>
        {onSettings && <Focusable class="btn" onClick={onSettings}>{t('playlistSettings')}</Focusable>}
      </div>
    </div>
  );
}

export function Backdrop({ item, details }: { item?: Item; details?: Details }) {
  const wide = details?.backdrop ?? item?.backdrop;
  const poster = item?.kind === 'live' ? undefined : (details?.image ?? item?.image);
  const image = useImage(wide ?? poster);
  return (
    <div class="backdrop">
      {image && <div class={wide ? 'backdrop-art' : 'backdrop-art poster'} style={{ backgroundImage: `url("${image.replace(/"/g, '%22')}")` }} />}
      <div class="backdrop-shade" />
    </div>
  );
}

export function Info({ item, details, small }: { item: Item; details?: Details; small?: boolean }) {
  const rating = details?.rating ?? item.rating;
  const facts = [details?.year ?? item.year, details?.duration, details?.genre ?? item.genre].filter(Boolean);
  const plot = details?.plot ?? item.plot;
  return (
    <div class={small ? 'info small' : 'info'}>
      <h1 class="title">{item.name}</h1>
      <div class="meta">
        {rating && <span class="star">★ {rating}</span>}
        {facts.map((fact) => <span key={fact}>{fact}</span>)}
        {item.kind === 'live' && <span class="live-tag">{t('liveTag')}</span>}
      </div>
      {plot && <p class="plot">{plot}</p>}
    </div>
  );
}
