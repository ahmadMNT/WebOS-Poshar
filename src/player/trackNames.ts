/** Turns what a stream says about a track into something readable. */
import { t } from '../i18n';

/** Two and three letter codes, each language written in itself. */
const LANGUAGES: [string, string][] = [
  ['ar ara', 'العربية'], ['en eng', 'English'], ['fr fre fra', 'Français'], ['de ger deu', 'Deutsch'],
  ['es spa', 'Español'], ['it ita', 'Italiano'], ['tr tur', 'Türkçe'], ['fa per fas', 'فارسی'], ['ku kur', 'Kurdî'],
  ['ur urd', 'اردو'], ['hi hin', 'हिन्दी'], ['ru rus', 'Русский'], ['pt por', 'Português'], ['nl dut nld', 'Nederlands'],
  ['pl pol', 'Polski'], ['zh chi zho', '中文'], ['ja jpn', '日本語'], ['ko kor', '한국어'], ['hu hun', 'Magyar'],
  ['sv swe', 'Svenska'], ['da dan', 'Dansk'], ['no nor', 'Norsk'], ['fi fin', 'Suomi'], ['el gre ell', 'Ελληνικά'],
  ['he heb', 'עברית'],
];

export function languageName(code?: string): string | undefined {
  const wanted = (code ?? '').toLowerCase().split('-')[0];
  if (!wanted) return undefined;
  return LANGUAGES.find(([codes]) => codes.split(' ').indexOf(wanted) >= 0)?.[1];
}

export interface RawTrack {
  language?: string;
  label?: string;
}

/** One name per track; repeats are numbered so they can be told apart. */
export function trackNames(tracks: RawTrack[]): string[] {
  const names = tracks.map((track, i) => languageName(track.language) ?? (track.label?.trim() || t('track', { n: i + 1 })));
  return names.map((name, i) => {
    const before = names.slice(0, i).filter((n) => n === name).length;
    return names.indexOf(name) !== names.lastIndexOf(name) ? `${name} ${before + 1}` : name;
  });
}
