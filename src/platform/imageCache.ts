/**
 * Keeps every picture (posters, channel logos, episode images) on the TV after the first download,
 * until the viewer clears the cache in Settings.
 */
import { useEffect, useState } from 'preact/hooks';
import { proxied } from './http';

const DATABASE = 'zoooz-images';
const STORE = 'images';
/** Pictures kept ready in memory; the rest are read back from storage when needed. */
const IN_MEMORY = 600;
/** Downloads at once, so fast scrolling doesn't swamp the TV. */
const AT_ONCE = 6;

export const isCacheable = (url: string) => /^https?:\/\//i.test(url);

const ready = new Map<string, string>();
const loading = new Map<string, Promise<string>>();

let database: Promise<IDBDatabase | null> | undefined;
function open(): Promise<IDBDatabase | null> {
  database ??= new Promise((resolve) => {
    try {
      const request = indexedDB.open(DATABASE, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onsuccess = () => resolve(request.result);
      // No storage: pictures still show, they just aren't kept.
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return database;
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  const db = await open();
  if (!db) return undefined;
  return new Promise((resolve) => {
    try {
      const transaction = db.transaction(STORE, mode);
      const request = work(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => resolve(undefined);
      transaction.onabort = () => resolve(undefined); // storage is full
    } catch {
      resolve(undefined);
    }
  });
}

let active = 0;
const waiting: (() => void)[] = [];

async function download(url: string): Promise<Blob> {
  if (active >= AT_ONCE) await new Promise<void>((resolve) => waiting.push(resolve));
  active++;
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 20000);
  try {
    const response = await fetch(proxied(url), { signal: abort.signal });
    const blob = await response.blob();
    // Servers often answer a missing picture with a web page; don't keep those.
    if (!response.ok || !blob.size || blob.type.startsWith('text/')) throw new Error('not a picture');
    return blob;
  } finally {
    clearTimeout(timer);
    active--;
    waiting.shift()?.();
  }
}

function keepReady(url: string, local: string) {
  ready.set(url, local);
  if (ready.size <= IN_MEMORY) return;
  const oldest = ready.keys().next().value as string;
  URL.revokeObjectURL(ready.get(oldest)!);
  ready.delete(oldest);
}

/** A local address for the picture, downloading it only if it isn't saved yet. */
export function cachedImage(url: string): Promise<string> {
  const known = ready.get(url);
  if (known) return Promise.resolve(known);
  let pending = loading.get(url);
  if (!pending) {
    pending = (async () => {
      let blob = (await run<Blob | undefined>('readonly', (store) => store.get(url))) as Blob | undefined;
      if (!blob) {
        blob = await download(url);
        const fresh = blob;
        run('readwrite', (store) => store.put(fresh, url));
      }
      const local = URL.createObjectURL(blob);
      keepReady(url, local);
      return local;
    })();
    loading.set(url, pending);
    pending.then(
      () => loading.delete(url),
      () => loading.delete(url),
    );
  }
  return pending;
}

/**
 * The address to show for a picture: the saved copy once there is one. If it can't be saved
 * (some servers refuse), the original address is used.
 */
export function useImage(url: string | undefined): string | undefined {
  const [loaded, setLoaded] = useState<{ from: string; show: string }>();
  useEffect(() => {
    if (!url || !isCacheable(url) || ready.has(url)) return;
    let current = true;
    cachedImage(url).then(
      (show) => current && setLoaded({ from: url, show }),
      () => current && setLoaded({ from: url, show: url }),
    );
    return () => {
      current = false;
    };
  }, [url]);
  if (!url) return undefined;
  if (!isCacheable(url)) return url;
  return ready.get(url) ?? (loaded?.from === url ? loaded.show : undefined);
}

export async function imageCacheSize(): Promise<{ count: number; bytes: number }> {
  const all = ((await run('readonly', (store) => store.getAll())) as Blob[] | undefined) ?? [];
  return { count: all.length, bytes: all.reduce((sum, blob) => sum + (blob?.size ?? 0), 0) };
}

export async function clearImageCache() {
  await run('readwrite', (store) => store.clear());
  ready.forEach((local) => URL.revokeObjectURL(local));
  ready.clear();
}
