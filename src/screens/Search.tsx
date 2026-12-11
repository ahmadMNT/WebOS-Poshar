/**
 * Keyboard on one side, results on the other. Opened from a section, it searches only that section.
 * Before anything is typed it shows what you opened from earlier searches.
 */
import { useMemo, useRef, useState } from 'preact/hooks';
import { t, type Language, type Word } from '../i18n';
import { openItem, useRouter } from '../router';
import { KEYBOARDS, searchItems } from '../search';
import { isFavorite } from '../store/data';
import { addSearched, sourceData, useData } from '../store/store';
import type { Item, Kind } from '../types';
import { PosterCard } from '../ui/Cards';
import { activeLibrary, useAsync, useAutoFocus } from '../ui/common';
import { Focusable } from '../ui/Focusable';
import { TvInput } from '../ui/TvInput';
import { VirtualGrid } from '../ui/VirtualGrid';

const KINDS: Kind[] = ['live', 'movie', 'series'];
const PROMPT: Record<Kind, Word> = { live: 'searchLive', movie: 'searchMovie', series: 'searchSeries' };
const TITLE: Record<Kind, Word> = { live: 'liveTv', movie: 'movies', series: 'series' };

async function load(kind?: Kind): Promise<Item[]> {
  const library = activeLibrary();
  if (kind) return (await library.catalog(kind)).items;
  const catalogs = await Promise.all(KINDS.map((k) => library.catalog(k).catch(() => null)));
  return catalogs.reduce<Item[]>((all, c) => all.concat(c?.items ?? []), []);
}

export function Search({ kind, active }: { kind?: Kind; active: boolean }) {
  const router = useRouter();
  const data = useData();
  const saved = sourceData(data);
  const everything = useAsync(() => load(kind), [kind]);
  const [query, setQuery] = useState('');
  // The keyboard starts in English whatever the app's language; one button switches it.
  const [layout, setLayout] = useState<Language>('en');
  const screen = useRef<HTMLDivElement>(null);
  useAutoFocus(screen, active, true);

  const typed = !!query.trim();
  const found = useMemo(() => searchItems(everything.data ?? [], query, kind), [query, everything.data, kind]);
  const history = saved.searched.filter((i) => !kind || i.kind === kind);
  const results = typed ? found : history;

  const open = (item: Item) => {
    openItem(router, item, results.filter((i) => i.kind === 'live'));
    addSearched(item);
  };

  return (
    <div ref={screen} class="page">
      <div class="search-side">
        <TvInput label={t(kind ? PROMPT[kind] : 'search')} value={query} onChange={setQuery}
          placeholder={kind ? '' : t('searchAll')} />
        <div class={`keyboard keys-${data.keyboardSize}`} data-zone="keyboard" dir={layout === 'ar' ? 'rtl' : 'ltr'}>
          {KEYBOARDS[layout].map((k, i) => (
            <Focusable key={k} class="key" autoFocus={i === 0} onClick={() => setQuery((q) => q + k)}>{k}</Focusable>
          ))}
        </div>
        <div class="keyboard" data-zone="keyboard-actions">
          <Focusable class="key long" onClick={() => setQuery((q) => `${q} `)}>{t('space')}</Focusable>
          <Focusable class="key long" onClick={() => setQuery((q) => q.slice(0, -1))}>{t('delete')}</Focusable>
          <Focusable class="key long" onClick={() => setQuery('')}>{t('clear')}</Focusable>
          <Focusable class="key long switch" onClick={() => setLayout(layout === 'ar' ? 'en' : 'ar')}>
            {layout === 'ar' ? 'English' : 'عربي'}
          </Focusable>
        </div>
      </div>

      <div class="search-results">
        <div class="main-head">
          <h2>{typed ? t(kind ? TITLE[kind] : 'searchAll') : t('searchHistory')}</h2>
        </div>
        {typed && everything.loading ? <p class="empty">{t('loadingPlaylist')}</p>
        : typed && everything.error ? <p class="empty">{everything.error}</p>
        : !results.length ? <p class="empty">{typed ? t('nothingFound', { query: query.trim() }) : t('noSearchHistory')}</p>
        : (
          <VirtualGrid
            key={typed ? query : ''}
            zone="results"
            items={results}
            keyOf={(i) => `${i.kind}:${i.id}`}
            columns={6}
            cellWidth={188}
            cellHeight={262}
            gapX={20}
            gapY={18}
            rows={3}
            height={840}
            render={(item) => (
              <PosterCard item={item} isFavorite={isFavorite(saved, item)} onOpen={() => open(item)} />
            )}
          />
        )}
      </div>
    </div>
  );
}
