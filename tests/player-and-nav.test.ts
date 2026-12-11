import { describe, expect, it } from 'vitest';
import { nearest, type Box } from '../src/nav/geometry';
import { attemptsFor } from '../src/player/attempts';
import { formatStep, formatTime, seekTarget } from '../src/player/time';

describe('time shift', () => {
  it('stays inside the playable range', () => {
    expect(seekTarget(100, 30, 0, 500)).toBe(130);
    expect(seekTarget(100, -300, 40, 500)).toBe(40);
    expect(seekTarget(490, 60, 0, 500)).toBe(500);
  });

  it('formats times and skip lengths', () => {
    expect(formatTime(65)).toBe('1:05');
    expect(formatTime(3725)).toBe('1:02:05');
    expect(formatStep(15)).toBe('15 sec');
    expect(formatStep(120)).toBe('2 min');
  });
});

describe('stream attempts', () => {
  it('tries the TV player first for HLS, then the .ts fallback', () => {
    expect(attemptsFor('http://x/1.m3u8', 'http://x/1.ts').map((a) => a.engine)).toEqual(['native', 'hls', 'mpegts', 'native']);
  });

  it('leaves movie files to the TV player', () => {
    expect(attemptsFor('http://x/1.mkv?token=a')).toEqual([{ url: 'http://x/1.mkv?token=a', engine: 'native' }]);
  });
});

describe('arrow keys', () => {
  const box = (left: number, top: number): Box => ({ left, top, right: left + 100, bottom: top + 50 });

  it('prefers the neighbour in the same row or column', () => {
    const here = box(200, 200);
    const boxes = [box(320, 200), box(310, 300), box(200, 270), box(200, 400)];
    expect(nearest(here, boxes, 'right')).toBe(0);
    expect(nearest(here, boxes, 'down')).toBe(2);
  });

  it('does not skip a short row that sits off to one side', () => {
    const favoriteButton: Box = { left: 515, top: 440, right: 755, bottom: 514 };
    const seasonButton: Box = { left: 260, top: 700, right: 420, bottom: 760 };
    const episodeBelow: Box = { left: 440, top: 772, right: 764, bottom: 956 };
    expect(nearest(favoriteButton, [episodeBelow, seasonButton], 'down')).toBe(1);
  });

  it('stays put when there is nothing that way', () => {
    expect(nearest(box(0, 0), [box(200, 0)], 'left')).toBe(-1);
  });
});
