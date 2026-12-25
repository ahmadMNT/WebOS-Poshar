/** Sections on the side: General, Tabs and items, Player, Subtitles and Playlists. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { t, type Word } from '../i18n';
import { focusedByPointer } from '../nav/focus';
import { youtubeHasAds } from '../platform/device';
import { clearImageCache, imageCacheSize } from '../platform/imageCache';
import {
  COLOR_VALUES, CUE_PIXELS, SUBTITLE_ALIGNMENTS, SUBTITLE_COLORS, SUBTITLE_POSITIONS, TEXT_SIZES,
  type SubtitlePosition, type SubtitleStyle,
} from '../player/subtitleStyle';
import { formatStep } from '../player/time';
import { useRouter } from '../router';
import { forgetLibrary } from '../sources/library';
import { EXTRA_TABS, SKIP_CHOICES } from '../store/data';
import { getData, removeSource, setData, useData } from '../store/store';
import { CardFace } from '../ui/Cards';
import { useAutoFocus } from '../ui/common';
import { Focusable } from '../ui/Focusable';
import { LanguageChips } from '../ui/LanguageChips';
import { cardLook, homeCards } from '../ui/sizes';
import { APPEARANCES, COLORS, SWATCHES, THEMES, themeOf } from '../ui/theme';
import { PhoneRemote } from './PhoneRemote';
import { toast } from '../ui/toast';

type Section = 'general' | 'display' | 'player' | 'subtitles' | 'playlists' | 'phone';
const SECTIONS: Section[] = ['general', 'display', 'player', 'subtitles', 'playlists', 'phone'];

/** Where the sample text sits in the preview, from the bottom. */
const PREVIEW_HEIGHT: Record<SubtitlePosition, string> = { low: '3%', normal: '12%', high: '42%', highest: '72%' };
const POSITION_NAME: Record<SubtitlePosition, Word> = { low: 'low', normal: 'normal', high: 'high', highest: 'highest' };

/** A row of choices with one picked. */
function Choices<T extends string | number>({ zone, options, value, label, onPick, swatch }: {
  zone: string;
  options: readonly T[];
  value: T;
  label: (option: T) => string;
  onPick: (option: T) => void;
  /** A color dot shown before the label. */
  swatch?: (option: T) => string;
}) {
  return (
    <div class="chips" data-zone={zone}>
      {options.map((option) => (
        <Focusable key={option} class={option === value ? 'chip chosen' : 'chip'} current={option === value}
          onClick={() => onPick(option)}>
          {swatch && <span class="swatch" style={{ background: swatch(option) }} />}
          {label(option)}
        </Focusable>
      ))}
    </div>
  );
}

/** A row of choices where any number can be ticked. */
function Ticks<T extends string>({ zone, options, ticked, label, onChange }: {
  zone: string;
  options: readonly T[];
  ticked: T[];
  label: (option: T) => string;
  onChange: (ticked: T[]) => void;
}) {
  return (
    <div class="chips" data-zone={zone}>
      {options.map((option) => {
        const on = ticked.indexOf(option) >= 0;
        return (
          <Focusable key={option} class={on ? 'chip chosen' : 'chip'} current={on}
            onClick={() => onChange(options.filter((o) => (o === option ? !on : ticked.indexOf(o) >= 0)))}>
            {on ? '✓ ' : ''}{label(option)}
          </Focusable>
        );
      })}
    </div>
  );
}

/** How much room the saved pictures take, and a button to delete them. */
function ImageCache() {
  const [size, setSize] = useState<{ count: number; bytes: number }>();
  useEffect(() => {
    imageCacheSize().then(setSize);
  }, []);
  const clear = async () => {
    await clearImageCache();
    setSize(await imageCacheSize());
    toast(t('cacheCleared'));
  };
  return (
    <>
      <h3>
        {t('imageCache')}
        {size && <small>{t('cacheSize', { count: size.count, size: (size.bytes / 1048576).toFixed(1) })}</small>}
      </h3>
      <div class="chips" data-zone="cache">
        <Focusable class="chip" onClick={clear}>{t('clearCache')}</Focusable>
      </div>
    </>
  );
}

function General() {
  const data = useData();
  return (
    <>
      {/* First, and named in both languages, so it can be found whichever one is showing. */}
      <h3>Language · اللغة</h3>
      <LanguageChips />

      <h3>{t('appearance')}</h3>
      <Choices zone="appearance" options={APPEARANCES} value={data.appearance} label={(appearance) => t(appearance)}
        onPick={(appearance) => setData({ ...getData(), appearance })} />

      <h3>{t('theme')}</h3>
      <Choices zone="theme" options={THEMES.map((theme) => theme.id)} value={data.theme} label={(id) => t(id)}
        onPick={(theme) => setData({ ...getData(), theme, color: themeOf(theme).color })} />

      <h3>{t('color')} <small>{t('colorHelp')}</small></h3>
      <Choices zone="color" options={COLORS} value={data.color} label={(color) => t(color)} swatch={(color) => SWATCHES[color]}
        onPick={(color) => setData({ ...getData(), color })} />

      <h3>{t('keyboardSize')}</h3>
      <Choices zone="keyboard-size" options={TEXT_SIZES} value={data.keyboardSize} label={(size) => t(size)}
        onPick={(keyboardSize) => setData({ ...getData(), keyboardSize })} />
      <div class={`keys-${data.keyboardSize}`}>
        {['A', 'B', 'C', 'ا', 'ب'].map((letter) => <span key={letter} class="key-sample key">{letter}</span>)}
      </div>

      <h3>{t('homeRecent')}</h3>
      <Ticks zone="home-recent" options={['movie', 'series', 'live'] as const} ticked={data.homeRecent}
        label={(kind) => t(kind === 'movie' ? 'movies' : kind === 'series' ? 'series' : 'liveTv')}
        onChange={(homeRecent) => setData({ ...getData(), homeRecent })} />

      <h3>{t('newBanner')} <small>{t('newBannerHelp')}</small></h3>
      <Choices zone="new-banner" options={['on', 'off'] as const} value={data.newBanner ? 'on' : 'off'}
        label={(state) => t(state)} onPick={(state) => setData({ ...getData(), newBanner: state === 'on' })} />

      <h3>{t('extraTabs')} <small>{t(youtubeHasAds() ? 'youtubeHelpSamsung' : 'youtubeHelp')}</small></h3>
      <Ticks zone="extra-tabs" options={EXTRA_TABS} ticked={data.extraTabs} label={(tab) => t(tab)}
        onChange={(extraTabs) => setData({ ...getData(), extraTabs })} />

      <ImageCache />
    </>
  );
}

/** The tabs, then the cards, then their titles, and how Live TV lists its channels. */
function Display() {
  const data = useData();
  return (
    <>
      <h3>{t('tabSize')} <small>{t('tabSizeHelp')}</small></h3>
      <Choices zone="tab-size" options={TEXT_SIZES} value={data.tabSize} label={(size) => t(size)}
        onPick={(tabSize) => setData({ ...getData(), tabSize })} />

      <h3>{t('itemSize')} <small>{t('itemSizeHelp')}</small></h3>
      <Choices zone="item-size" options={TEXT_SIZES} value={data.itemSize} label={(size) => t(size)}
        onPick={(itemSize) => setData({ ...getData(), itemSize })} />

      <h3>{t('cardShape')} <small>{t('cardShapeHelp')}</small></h3>
      <Choices zone="card-shape" options={['tall', 'wide'] as const} value={data.cardShape} label={(shape) => t(shape)}
        onPick={(cardShape) => setData({ ...getData(), cardShape })} />

      <h3>{t('titleSize')} <small>{t('titleSizeHelp')}</small></h3>
      <Choices zone="title-size" options={TEXT_SIZES} value={data.titleSize} label={(size) => t(size)}
        onPick={(titleSize) => setData({ ...getData(), titleSize })} />

      <h3>{t('titlePlace')}</h3>
      <Choices zone="title-place" options={['on', 'under'] as const} value={data.titlePlace}
        label={(place) => t(place === 'on' ? 'titleOnImage' : 'titleUnderImage')}
        onPick={(titlePlace) => setData({ ...getData(), titlePlace })} />

      <h3>{t('channelLayout')}</h3>
      <Choices zone="channel-layout" options={['list', 'grid'] as const} value={data.channelLayout}
        label={(layout) => t(layout)} onPick={(channelLayout) => setData({ ...getData(), channelLayout })} />
    </>
  );
}

/** A card as it will look on Home. It stays in view while the choices scroll. */
function SampleCard() {
  const data = useData();
  const { cellWidth, cellHeight } = homeCards(data.itemSize, cardLook(data), themeOf(data.theme).homeRoom);
  return (
    <div class="size-sample" style={{ width: `${cellWidth}px`, height: `${cellHeight}px` }}>
      <div class="card item"><CardFace name={t('sampleTitle')} /></div>
    </div>
  );
}

/** Everything about watching. */
function PlayerSettings() {
  const data = useData();
  return (
    <>
      <h3>{t('skipTime')} <small>{t('skipHelp')}</small></h3>
      <Choices zone="skip" options={SKIP_CHOICES} value={data.skipSeconds} label={formatStep}
        onPick={(skipSeconds) => setData({ ...getData(), skipSeconds })} />

      <h3>{t('timeSize')}</h3>
      <div class={`times-${data.timeSize}`}>
        <Choices zone="time-size" options={TEXT_SIZES} value={data.timeSize} label={(size) => t(size)}
          onPick={(timeSize) => setData({ ...getData(), timeSize })} />
        <div class="timeline time-sample" dir="ltr"><span>12:34</span><div class="bar"><i style={{ width: '30%' }} /></div><span>1:45:00</span></div>
      </div>

      <h3>{t('menuSide')}</h3>
      <Choices zone="menu-side" options={['right', 'left'] as const} value={data.menuSide} label={(side) => t(side)}
        onPick={(menuSide) => setData({ ...getData(), menuSide })} />

      <h3>{t('menuBackground')}</h3>
      <Choices zone="menu-background" options={['shadow', 'blur'] as const} value={data.menuBackground}
        label={(background) => t(background)} onPick={(menuBackground) => setData({ ...getData(), menuBackground })} />
    </>
  );
}

function Subtitles() {
  const style = useData().subtitleStyle;
  const change = (part: Partial<SubtitleStyle>) => setData({ ...getData(), subtitleStyle: { ...style, ...part } });
  return (
    <>
      <h3>{t('textSize')}</h3>
      <Choices zone="subtitle-size" options={TEXT_SIZES} value={style.size} label={(size) => t(size)}
        onPick={(size) => change({ size })} />

      <h3>{t('textColor')}</h3>
      <Choices zone="subtitle-color" options={SUBTITLE_COLORS} value={style.color} label={(color) => t(color)}
        swatch={(color) => COLOR_VALUES[color]} onPick={(color) => change({ color })} />

      <h3>{t('position')}</h3>
      <Choices zone="subtitle-position" options={SUBTITLE_POSITIONS} value={style.position}
        label={(position) => t(POSITION_NAME[position])} onPick={(position) => change({ position })} />

      <h3>{t('alignment')} <small>{t('alignmentNote')}</small></h3>
      <Choices zone="subtitle-align" options={SUBTITLE_ALIGNMENTS} value={style.align} label={(align) => t(align)}
        onPick={(align) => change({ align })} />

      <div class="subtitle-preview">
        <span style={{
          color: COLOR_VALUES[style.color],
          fontSize: `${Math.round(CUE_PIXELS[style.size] * 0.75)}px`,
          bottom: PREVIEW_HEIGHT[style.position],
          textAlign: style.align,
        }}>
          {t('subtitlePreview')}
        </span>
      </div>
    </>
  );
}

function Playlists() {
  const router = useRouter();
  const data = useData();
  const [confirming, setConfirming] = useState<string>();

  const use = (id: string) => {
    setData({ ...data, activeId: id });
    router.restart();
  };
  const reload = () => {
    if (data.activeId) forgetLibrary(data.activeId);
    router.restart();
    toast(t('reloading'));
  };
  const remove = (id: string) => {
    if (confirming !== id) return setConfirming(id);
    forgetLibrary(id);
    const wasActive = id === data.activeId;
    removeSource(id);
    setConfirming(undefined);
    if (wasActive) router.restart();
  };

  return (
    <>
      <h3>{t('playlists')}</h3>
      <div class="options" data-zone="playlists">
        {data.sources.slice(0, 4).map((source) => (
          <div class="source" key={source.id}>
            <Focusable class={source.id === data.activeId ? 'option chosen' : 'option'} current={source.id === data.activeId}
              onClick={() => use(source.id)}>
              {source.name}
              <small>
                {t(source.type === 'm3u' ? 'm3uLink' : 'xtreamLogin')}
                {source.id === data.activeId ? ` · ${t('inUse')}` : ''}
              </small>
            </Focusable>
            <Focusable class="chip" onClick={() => router.push({ name: 'add', type: source.type, edit: source.id })}>
              {t('edit')}
            </Focusable>
            <Focusable class="chip" onClick={() => remove(source.id)}>
              {t(confirming === source.id ? 'confirmRemove' : 'remove')}
            </Focusable>
          </div>
        ))}
      </div>
      <div class="chips" data-zone="add">
        <Focusable class="chip" onClick={() => router.push({ name: 'add', type: 'm3u' })}>{t('addM3u')}</Focusable>
        <Focusable class="chip" onClick={() => router.push({ name: 'add', type: 'xtream' })}>{t('addXtream')}</Focusable>
        <Focusable class="chip" onClick={reload}>{t('reload')}</Focusable>
      </div>
    </>
  );
}

/** Scrolls a section that is longer than the screen, so what the remote moved onto is in the middle. */
function keepInView(event: FocusEvent) {
  if (focusedByPointer()) return;
  const panel = event.currentTarget as HTMLElement;
  const box = panel.getBoundingClientRect();
  const row = (event.target as HTMLElement).getBoundingClientRect();
  // The app is drawn at 1920 wide and scaled to the screen.
  const scale = box.height / panel.offsetHeight || 1;
  panel.scrollTop += ((row.top + row.bottom) / 2 - (box.top + box.bottom) / 2) / scale;
}

export function Settings({ active }: { active: boolean }) {
  useData();
  const [section, setSection] = useState<Section>('general');
  const screen = useRef<HTMLDivElement>(null);
  useAutoFocus(screen, active, true);

  return (
    <div ref={screen} class="page settings">
      <div class="settings-menu" data-zone="sections" data-column>
        {SECTIONS.map((name) => (
          <Focusable key={name} class={name === section ? 'category chosen' : 'category'} current={name === section}
            autoFocus={name === section}
            // The remote opens a section as it moves onto it; the pointer has to click.
            onFocus={() => !focusedByPointer() && setSection(name)}
            onClick={() => setSection(name)}>
            <span>{t(name)}</span>
          </Focusable>
        ))}
      </div>
      {/* A new one for every section, so each starts at its top. */}
      <div key={section} class={`settings-panel ${section}`} data-column onFocusCapture={keepInView}>
        {section === 'general' ? <General />
        : section === 'display' ? <Display />
        : section === 'player' ? <PlayerSettings />
        : section === 'subtitles' ? <Subtitles />
        : section === 'phone' ? <PhoneRemote />
        : <Playlists />}
      </div>
      {section === 'display' && <SampleCard />}
    </div>
  );
}
