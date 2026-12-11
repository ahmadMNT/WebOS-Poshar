import { t } from '../i18n';

export function formatTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds || 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const two = (n: number) => (n < 10 ? `0${n}` : String(n));
  return h ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}

/** Label for a skip length: "15 sec", "2 min". */
export const formatStep = (seconds: number) =>
  seconds < 60 ? t('seconds', { n: seconds }) : t('minutes', { n: seconds / 60 });

/** Where a skip lands, kept inside the part of the stream that can be played. */
export function seekTarget(position: number, delta: number, start: number, end: number): number {
  return Math.min(Math.max(position + delta, start), Math.max(start, end));
}
