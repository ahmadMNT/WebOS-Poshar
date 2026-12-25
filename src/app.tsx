/** Screen stack, top menu and remote keys. */
import type { ComponentType } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { setLanguage, t, type Word } from './i18n';
import { focusDefault, focusElement, moveFocus, pressOk, releaseOk } from './nav/focus';
import { dispatchKey } from './nav/keys';
import { exitApp, leaveFromHome, openYoutube } from './platform/device';
import { keyName } from './platform/keys';
import { setupRemote } from './remote/session';
import { remoteTv } from './remote/tv';
import { RouterContext, type Route, type Router } from './router';
import { AddSource, Welcome } from './screens/AddSource';
import { Browse } from './screens/Browse';
import { Details } from './screens/Details';
import { Favorites } from './screens/Favorites';
import { Home } from './screens/Home';
import { Player } from './screens/Player';
import { Search } from './screens/Search';
import { Settings } from './screens/Settings';
import { activeSource, getData, useData } from './store/store';
import { Focusable } from './ui/Focusable';
import { GearIcon, HeartIcon, HomeIcon, LiveIcon, MoviesIcon, SearchIcon, SeriesIcon, YoutubeIcon } from './ui/icons';
import { Mark } from './ui/Mark';
import { applySizes } from './ui/sizes';
import { applyTheme, themeOf } from './ui/theme';
import { Toast, toast } from './ui/toast';

interface Entry {
  id: number;
  route: Route;
}

let lastId = 0;
const entry = (route: Route): Entry => ({ id: ++lastId, route });
const startRoute = (): Route => (activeSource(getData()) ? { name: 'home' } : { name: 'welcome' });

interface Tab {
  label: Word;
  route: Route;
  icon: ComponentType<{ filled?: boolean }>;
}

const TABS: Tab[] = [
  { label: 'home', route: { name: 'home' }, icon: HomeIcon },
  { label: 'movies', route: { name: 'browse', kind: 'movie' }, icon: MoviesIcon },
  { label: 'series', route: { name: 'browse', kind: 'series' }, icon: SeriesIcon },
  { label: 'liveTv', route: { name: 'browse', kind: 'live' }, icon: LiveIcon },
];
const FAVORITES_TAB: Tab = { label: 'favorites', route: { name: 'favorites' }, icon: HeartIcon };

const tabKey = (route: Route) => (route.name === 'browse' ? route.kind : route.name);

function renderScreen(route: Route, active: boolean) {
  switch (route.name) {
    case 'home': return <Home active={active} />;
    case 'browse': return <Browse key={route.kind} kind={route.kind} active={active} />;
    case 'favorites': return <Favorites active={active} />;
    case 'search': return <Search key={route.kind ?? 'all'} kind={route.kind} active={active} />;
    case 'settings': return <Settings active={active} />;
    case 'welcome': return <Welcome active={active} />;
    case 'add': return <AddSource type={route.type} edit={route.edit} active={active} />;
    case 'details': return <Details item={route.item} active={active} />;
    case 'player':
      return <Player item={route.item} queue={route.queue} episode={route.episode} episodes={route.episodes} active={active} />;
  }
}

export function App() {
  const data = useData();
  // Set before anything below is drawn, so every screen reads the chosen language.
  setLanguage(data.language);
  const [stack, setStack] = useState<Entry[]>(() => [entry(startRoute())]);
  const [exiting, setExiting] = useState(false);
  const stackRef = useRef(stack);
  stackRef.current = stack;
  /** What had focus on each screen, to put it back on return. */
  const memory = useRef(new Map<number, Element | null>());
  const top = stack[stack.length - 1];

  const router = useMemo<Router>(() => {
    const remember = () => {
      const current = stackRef.current;
      memory.current.set(current[current.length - 1].id, document.activeElement);
    };
    const leaveFocus = () => (document.activeElement as HTMLElement | null)?.blur();
    return {
      push: (route) => {
        remember();
        leaveFocus();
        setStack((s) => [...s, entry(route)]);
      },
      back: () => {
        if (stackRef.current.length === 1) return leaveFromHome(() => setExiting(true));
        leaveFocus();
        setStack((s) => s.slice(0, -1));
      },
      tab: (route) => {
        leaveFocus();
        setStack((s) => (route.name === 'home' ? [s[0]] : [s[0], entry(route)]));
      },
      restart: () => {
        leaveFocus();
        memory.current.clear();
        setStack([entry(startRoute())]);
      },
    };
  }, []);

  useEffect(() => applyTheme(data.theme, data.color, data.appearance), [data.theme, data.color, data.appearance]);
  useEffect(() => applySizes(data), [data.titleSize, data.itemSize, data.tabSize, data.titlePlace]);

  // Listens for the phone remote, if it has been turned on.
  useEffect(() => setupRemote((link) => remoteTv(router, link)), []);

  useEffect(() => {
    const stage = document.getElementById('stage')!;
    stage.dir = data.language === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = data.language;
  }, [data.language]);

  // At once, before the screen looks for something to focus itself: passing over another card
  // or category on the way would scroll the list or open that category.
  useEffect(() => {
    const saved = memory.current.get(top.id);
    if (saved?.isConnected) focusElement(saved);
  }, [top.id]);

  useEffect(() => {
    if (!exiting) return;
    const timer = setTimeout(() => focusDefault(), 30);
    return () => clearTimeout(timer);
  }, [exiting]);

  const exitingRef = useRef(exiting);
  exitingRef.current = exiting;

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      const key = keyName(event);
      const typing = document.activeElement instanceof HTMLInputElement ? document.activeElement : null;
      if (typing) {
        // While the keyboard is open, only these keys leave the field.
        if (!key || key === 'left' || key === 'right' || event.keyCode === 8) return;
        event.preventDefault();
        typing.blur();
        focusElement(typing.closest('.f'));
        if (key === 'up' || key === 'down') moveFocus(key);
        else if (key === 'ok') moveFocus('down');
        return;
      }
      if (!key) return;
      event.preventDefault();
      if (exitingRef.current && key === 'back') return setExiting(false);
      if (!exitingRef.current && dispatchKey(key, event.repeat)) return;
      if (key === 'left' || key === 'right' || key === 'up' || key === 'down') moveFocus(key);
      else if (key === 'ok') pressOk(event.repeat);
      else if (key === 'back') router.back();
    };
    const up = (event: KeyboardEvent) => {
      if (keyName(event) === 'ok') releaseOk();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  const { sideTabs } = themeOf(data.theme);
  const showMenu = !['player', 'welcome', 'add'].includes(top.route.name);
  const section = [...stack].reverse().find((e) => e.route.name !== 'details' && e.route.name !== 'player');
  // Searching keeps the tab it was opened from highlighted.
  const searching = section?.route.name === 'search';
  const currentTab =
    section?.route.name === 'search' ? (section.route.from ?? 'home') : section ? tabKey(section.route) : 'home';
  // Searching from Movies, Series or Live TV looks only there.
  const searchKind =
    section?.route.name === 'browse' || section?.route.name === 'search' ? section.route.kind : undefined;

  return (
    <RouterContext.Provider value={router}>
      {stack.map((e) => (
        <div key={e.id} class={e === top ? 'screen' : 'screen hidden'} data-active-screen={e === top ? '' : undefined}>
          {renderScreen(e.route, e === top && !exiting)}
        </div>
      ))}

      {showMenu && (
        <header class="top" data-side={sideTabs ? '' : undefined}>
          <div class="logo"><Mark /></div>
          <nav class="menu" data-zone="menu">
            {(data.extraTabs.indexOf('favorites') >= 0 ? TABS.concat(FAVORITES_TAB) : TABS).map((tab) => {
              // Side by side, the search icon and a tab both lit would look like one block.
              const chosen = tabKey(tab.route) === currentTab && !(sideTabs && searching);
              return (
                <Focusable key={tab.label} class={chosen ? 'tab chosen' : 'tab'} current={chosen} name={t(tab.label)}
                  onClick={() => router.tab(tab.route)}>
                  {sideTabs ? <tab.icon filled={chosen} /> : t(tab.label)}
                </Focusable>
              );
            })}
            {data.extraTabs.indexOf('youtube') >= 0 && (
              <Focusable class="tab" name={t('youtube')} onClick={() => openYoutube(data.language, () => toast(t('youtubeFailed')))}>
                {sideTabs ? <YoutubeIcon /> : t('youtube')}
              </Focusable>
            )}
          </nav>
          <div class="icons" data-zone="icons">
            <Focusable class={searching ? 'round chosen' : 'round'} current={searching} name={t('search')}
              onClick={() => router.tab({ name: 'search', kind: searchKind, from: currentTab })}>
              <SearchIcon />
            </Focusable>
            <Focusable class={currentTab === 'settings' ? 'round chosen' : 'round'} current={currentTab === 'settings'} name={t('settings')}
              onClick={() => router.tab({ name: 'settings' })}>
              <GearIcon />
            </Focusable>
          </div>
        </header>
      )}

      {exiting && (
        <div class="dialog" data-modal>
          <div>
            <h2>{t('exitTitle')}</h2>
            <div class="actions">
              <Focusable class="btn" autoFocus onClick={() => setExiting(false)}>{t('keepWatching')}</Focusable>
              <Focusable class="btn" onClick={exitApp}>{t('exit')}</Focusable>
            </div>
          </div>
        </div>
      )}
      <Toast />
    </RouterContext.Provider>
  );
}
