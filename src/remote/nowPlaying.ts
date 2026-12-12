/** Lets the player tell the phone remote what is on. */
import { useEffect, useRef } from 'preact/hooks';
import type { Tracks } from '../player/tracks';

export interface NowPlaying {
  title: string;
  subtitle: string;
  live: boolean;
  paused: boolean;
  tracks?: Tracks;
}

const players: { current: () => NowPlaying }[] = [];

export function useNowPlaying(read: () => NowPlaying, active: boolean) {
  const ref = useRef(read);
  ref.current = read;
  useEffect(() => {
    if (!active) return;
    players.push(ref);
    return () => {
      players.splice(players.indexOf(ref), 1);
    };
  }, [active]);
}

export const nowPlaying = (): NowPlaying | null => (players.length ? players[players.length - 1].current() : null);
