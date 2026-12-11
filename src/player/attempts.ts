export type Engine = 'native' | 'hls' | 'mpegts';

export interface Attempt {
  url: string;
  engine: Engine;
}

/** Ways to try playing a stream, best first. The TV's own player always handles what it can. */
export function attemptsFor(url: string, altUrl?: string): Attempt[] {
  const attempts: Attempt[] = [];
  for (const address of [url, altUrl]) {
    if (!address) continue;
    const path = address.split('?')[0].toLowerCase();
    const engines: Engine[] =
      /\.m3u8$/.test(path) ? ['native', 'hls']
      : /\.ts$/.test(path) ? ['mpegts', 'native']
      : /\.(mp4|mkv|avi|mov|m4v|wmv|flv|webm)$/.test(path) ? ['native']
      : ['native', 'hls', 'mpegts'];
    engines.forEach((engine) => attempts.push({ url: address, engine }));
  }
  return attempts;
}
