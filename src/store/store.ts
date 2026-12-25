/** Keeps AppData on the TV (localStorage) and tells the screens when it changes. */
import { useEffect, useState } from 'preact/hooks';
import type { Item, Source } from '../types';
import { savedLook } from '../ui/theme';
import * as d from './data';

// Still the app's first name: changing it would erase everyone's saved playlists.
const KEY = 'lumo.v1';

function load(): d.AppData {
  // Until a language is chosen, follow the TV's.
  const fresh: d.AppData = {
    ...d.emptyData(),
    language: /^ar/i.test(navigator.language) ? 'ar' : 'en',
  };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (saved && Array.isArray(saved.sources)) {
      // Older versions started with the grid and saved that as if it had been picked. The list is the start now.
      if (!('cardShape' in saved)) delete saved.channelLayout;
      return { ...fresh, ...saved, ...savedLook(saved), homeRecent: d.recentKinds(saved.homeRecent), extraTabs: d.extraTabs(saved), subtitleStyle: { ...fresh.subtitleStyle, ...saved.subtitleStyle } };
    }
  } catch {
    // Unreadable data: start fresh rather than crash on launch.
  }
  return fresh;
}

let data = load();
const listeners = new Set<() => void>();

export const getData = () => data;

export function setData(next: d.AppData) {
  data = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // Storage full or blocked: the app still works for this session.
  }
  listeners.forEach((listener) => listener());
}

export function useData(): d.AppData {
  const [, setVersion] = useState(0);
  useEffect(() => {
    const listener = () => setVersion((v) => v + 1);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);
  return data;
}

export const activeSource = (from = data): Source | undefined => from.sources.find((s) => s.id === from.activeId);

export function sourceData(from = data): d.SourceData {
  const saved = from.activeId ? from.perSource[from.activeId] : undefined;
  // Fill in anything an older version of the app didn't save.
  return { ...d.emptySourceData(), ...saved };
}

export function updateSourceData(change: (current: d.SourceData) => d.SourceData) {
  const id = data.activeId;
  if (!id) return;
  setData({ ...data, perSource: { ...data.perSource, [id]: change(sourceData()) } });
}

export const toggleFavorite = (item: Item) => updateSourceData((s) => d.toggleFavorite(s, item));
export const addLatest = (item: Item) => updateSourceData((s) => d.addLatest(s, item));
export const removeLatest = (item: Item) => updateSourceData((s) => d.removeLatest(s, item));
export const addSearched = (item: Item) => updateSourceData((s) => d.addSearched(s, item));
export const saveProgress = (id: string, position: number, duration: number) =>
  updateSourceData((s) => ({ ...s, progress: { ...s.progress, [id]: { position, duration } } }));
export const setLastEpisode = (seriesId: string, episodeId: string) =>
  updateSourceData((s) => ({ ...s, lastEpisode: { ...s.lastEpisode, [seriesId]: episodeId } }));

export function addSource(source: Source) {
  setData({ ...data, sources: [...data.sources, source], activeId: source.id });
}

export function updateSource(source: Source) {
  setData(d.replaceSource(data, source));
}

export function removeSource(id: string) {
  const sources = data.sources.filter((s) => s.id !== id);
  const perSource = { ...data.perSource };
  delete perSource[id];
  const activeId = data.activeId === id ? (sources[0]?.id ?? null) : data.activeId;
  setData({ ...data, sources, perSource, activeId });
}
