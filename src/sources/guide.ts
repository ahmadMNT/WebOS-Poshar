/** Asks for channel guides a few at a time and remembers the answers while they are still true. */
import type { Item, Program } from '../types';

const AT_ONCE = 3;
const KEEP_SECONDS = 15 * 60;

export const nowSeconds = () => Date.now() / 1000;

/** What is on at `now`, and what follows it. */
export function onAir(programs: Program[], now: number): { current?: Program; next: Program[] } {
  return {
    current: programs.find((p) => p.start <= now && p.end > now),
    next: programs.filter((p) => p.start > now),
  };
}

export function guideKeeper(load: (item: Item) => Promise<Program[]>) {
  const kept = new Map<string, { until: number; programs: Promise<Program[]> }>();
  const waiting: (() => void)[] = [];
  let running = 0;

  const startNext = () => {
    // The newest request first: it is for what is on screen now.
    while (running < AT_ONCE && waiting.length) {
      running++;
      waiting.pop()!();
    }
  };

  return (item: Item): Promise<Program[]> => {
    const found = kept.get(item.id);
    if (found && found.until > nowSeconds()) return found.programs;
    const entry = {
      until: nowSeconds() + KEEP_SECONDS,
      programs: new Promise<Program[]>((resolve) => {
        waiting.push(() => {
          load(item)
            // A guide is an extra: without one the channel still plays.
            .catch((): Program[] => [])
            .then((programs) => {
              // Ask again once the last known program is over.
              if (programs.length) entry.until = Math.min(entry.until, programs[programs.length - 1].end);
              resolve(programs);
              running--;
              startNext();
            });
        });
      }),
    };
    kept.set(item.id, entry);
    startNext();
    return entry.programs;
  };
}
