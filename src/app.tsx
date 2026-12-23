/** Screen stack, top menu and remote keys. */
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
import { GearIcon, SearchIcon } from './ui/icons';
import { Mark } from './ui/Mark';
import { applySizes } from './ui/sizes';
import { applyTheme } from './ui/theme';
import { Toast, toast } from './ui/toast';

interface Entry {
  id: number;
  route: Route;
}

let lastId = 0;
const entry = (route: Route): Entry => ({ id: ++lastId, route });
const startRoute = (): Route => (activeSource(getData()) ? { name: 'home' } : { name: 'welcome' });

const TABS: { label: Word; route: Route }[] = [
  { label: 'home', route: { name: 'home' } },
  { label: 'movies', route: { name: 'browse', kind: 'movie' } },
  { label: 'series', route: { name: 'browse', kind: 'series' } },
  { label: 'liveTv', route: { name: 'browse', kind: 'live' } },
  { label: 'favorites', route: { name: 'favorites' } },
];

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

  useEffect(() => applyTheme(data.theme, data.appearance), [data.theme, data.appearance]);
  useEffect(() => applySizes(data.titleSize, data.itemSize, data.tabSize), [data.titleSize, data.itemSize, data.tabSize]);

  // Listens for the phone remote, if it has been turned on.
  useEffect(() => setupRemote((link) => remoteTv(router, link)), []);

  useEffect(() => {
    const stage = document.getElementById('stage')!;
    stage.dir = data.language === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = data.language;
  }, [data.language]);

  useEffect(() => {
    const saved = memory.current.get(top.id);
    if (!saved) return;
    const timer = setTimeout(() => saved.isConnected && focusElement(saved), 40);
    return () => clearTimeout(timer);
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
        <header class="top">
          <div class="logo"><Mark /></div>
          <nav class="menu" data-zone="menu">
            {TABS.map((tab) => (
              <Focusable key={tab.label} class={tabKey(tab.route) === currentTab ? 'tab chosen' : 'tab'}
                current={tabKey(tab.route) === currentTab} onClick={() => router.tab(tab.route)}>
                {t(tab.label)}
              </Focusable>
            ))}
            {data.youtubeTab && (
              <Focusable class="tab" onClick={() => openYoutube(data.language, () => toast(t('youtubeFailed')))}>
                {t('youtube')}
              </Focusable>
            )}
          </nav>
          <div class="icons" data-zone="icons">
            <Focusable class={searching ? 'round chosen' : 'round'}
              onClick={() => router.tab({ name: 'search', kind: searchKind, from: currentTab })}>
              <SearchIcon />
            </Focusable>
            <Focusable class={currentTab === 'settings' ? 'round chosen' : 'round'} onClick={() => router.tab({ name: 'settings' })}>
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
