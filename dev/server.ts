/**
 * Used by `npm run dev` only, never packaged:
 *  /__proxy  fetches playlist servers for the browser, which would otherwise block them.
 *  /mock     a pretend provider with made-up content, to try the app without a subscription.
 *            M3U:    http://localhost:5173/mock/playlist.m3u
 *            Xtream: server http://localhost:5173/mock, username demo, password demo
 */
import type { Plugin } from 'vite';

/** A public test video, standing in for every stream. */
const SAMPLE = 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8';

const LIVE_GROUPS = ['Sports', 'News', 'Kids', 'Documentary', 'Music'];
const CHANNELS = [
  'Arena Sports 1', 'Arena Sports 2', 'Goal Network', 'Courtside', 'Motor World', 'World News 24', 'City Report',
  'Market Watch', 'Kids Planet', 'Toon Box', 'Story Time', 'Nature HD', 'Deep Space', 'Beat Music', 'Classic Hits',
];
const PROGRAMS = ['Morning Report', 'The Long Road', 'Wild Coasts', 'Studio Live', 'Hidden Cities', 'Late Edition'];
const GENRES = ['Adventure', 'Drama', 'Comedy', 'Family'];
const MOVIES = [
  'Desert Crown', 'The Last Harbor', 'Zero Meridian', 'Salt & Smoke', 'Wild Atlas', 'Paper Moons', 'Little Comet',
  'Glass Mountain', 'The Quiet Tide', 'Copper Sky', 'Seven Bridges', 'Winter Orchard', 'Open Water', 'The Long Signal',
  'Amber Road', 'Second Summer', 'Night Ferry', 'Stone Garden', 'Silver Lining', 'Far Shore',
];
const SHOWS = ['Northern Line', 'House of Cedar', 'Deep Current', 'Red Valley', 'Night Shift', 'The Cartographers'];

/** An HSL color written as #rrggbb: the iPhone's SVG reader doesn't understand hsl(). */
function color(h: number, s: number, l: number) {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    const value = l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(255 * value).toString(16).padStart(2, '0');
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

function poster(n: number) {
  const hue = (n * 47) % 360;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 600"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color(hue, 45, 10)}"/><stop offset="1" stop-color="${color(hue, 70, 45)}"/></linearGradient></defs><rect width="400" height="600" fill="url(#s)"/><circle cx="260" cy="210" r="80" fill="${color((hue + 35) % 360, 90, 80)}"/><path d="M0 420L110 330L210 400L300 320L400 390V600H0Z" fill="${color(hue, 35, 18)}"/><path d="M0 500L130 420L250 490L400 430V600H0Z" fill="${color(hue, 30, 8)}"/></svg>`;
}

/** A wide frame of the same scene, for the picture behind a title. */
function backdrop(n: number) {
  const hue = (n * 47) % 360;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color(hue, 45, 12)}"/><stop offset="1" stop-color="${color(hue, 65, 52)}"/></linearGradient></defs><rect width="1920" height="1080" fill="url(#s)"/><circle cx="1390" cy="400" r="150" fill="${color((hue + 35) % 360, 90, 80)}"/><path d="M0 700L380 480L700 640L1080 420L1480 640L1920 470V1080H0Z" fill="${color(hue, 40, 30)}"/><path d="M0 830L460 640L820 800L1240 600L1620 790L1920 680V1080H0Z" fill="${color(hue, 35, 18)}"/><path d="M0 960L560 820L1100 940L1500 830L1920 930V1080H0Z" fill="${color(hue, 30, 9)}"/></svg>`;
}

function api(params: URLSearchParams, base: string): unknown {
  if (params.get('username') !== 'demo') return { user_info: { auth: 0 } };
  const art = (n: number) => `${base}/poster/${n}.svg`;
  const wide = (n: number) => [`${base}/backdrop/${n}.svg`];
  const categories = (names: string[]) => names.map((name, i) => ({ category_id: String(i + 1), category_name: name }));
  const info = (name: string) => ({
    plot: `A sample title. Descriptions, ratings and posters from your own provider appear here.`,
    genre: GENRES[name.length % GENRES.length],
    releasedate: '2026-03-01',
    rating: String(6 + (name.length % 30) / 10),
    duration: '01:52:00',
  });

  switch (params.get('action')) {
    case 'get_live_categories': return categories(LIVE_GROUPS);
    case 'get_live_streams':
      return CHANNELS.map((name, i) => ({ num: 101 + i, stream_id: i + 1, name, category_id: String(Math.floor(i / 3) + 1) }));
    case 'get_short_epg': {
      // Every fourth channel has no guide, as happens with real providers.
      const id = Number(params.get('stream_id'));
      const slot = 45 * 60;
      const first = Math.floor(Date.now() / 1000 / slot) * slot;
      return {
        epg_listings: id % 4 === 0 ? [] : [0, 1, 2, 3].map((n) => ({
          title: Buffer.from(PROGRAMS[(id + n) % PROGRAMS.length]).toString('base64'),
          start_timestamp: String(first + n * slot), stop_timestamp: String(first + (n + 1) * slot),
        })),
      };
    }
    case 'get_vod_categories': return categories(GENRES);
    case 'get_vod_streams':
      return MOVIES.map((name, i) => ({
        stream_id: 100 + i, name, category_id: String((i % GENRES.length) + 1), stream_icon: art(i),
        rating: info(name).rating, // Not in list order, so sorting by date shows.
        added: String(1760000000 - ((i * 7) % 20) * 5000), container_extension: 'm3u8',
      }));
    case 'get_vod_info': {
      const i = Number(params.get('vod_id')) - 100;
      return { info: { ...info(MOVIES[i] ?? 'This movie'), movie_image: art(i), backdrop_path: wide(i) } };
    }
    case 'get_series_categories': return categories(['Drama', 'Mystery']);
    case 'get_series':
      return SHOWS.map((name, i) => ({
        series_id: 500 + i, name, category_id: String((i % 2) + 1), cover: art(i + 30), backdrop_path: wide(i + 30), ...info(name),
        releaseDate: '2025-09-01', last_modified: String(1759999000 - ((i * 5) % 6) * 7000),
      }));
    case 'get_series_info': {
      const i = Number(params.get('series_id')) - 500;
      const season = (s: number) =>
        [1, 2, 3, 4, 5, 6].map((e) => ({
          id: `${500 + i}${s}${e}`, episode_num: e, season: s, title: `Chapter ${e}`, container_extension: 'm3u8',
          info: { movie_image: art(i + 30 + e) },
        }));
      return { info: { ...info(SHOWS[i] ?? 'This series'), cover: art(i + 30), backdrop_path: wide(i + 30) }, episodes: { '1': season(1), '2': season(2) } };
    }
    default:
      return { user_info: { auth: 1, status: 'Active', exp_date: '1900000000' } };
  }
}

function playlist(base: string) {
  const lines = ['#EXTM3U'];
  CHANNELS.forEach((name, i) => lines.push(`#EXTINF:-1 group-title="${LIVE_GROUPS[Math.floor(i / 3)]}",${name}`, `${base}/live/${i}.m3u8`));
  MOVIES.slice(0, 8).forEach((name, i) =>
    lines.push(`#EXTINF:-1 tvg-logo="${base}/poster/${i}.svg" group-title="${GENRES[i % GENRES.length]}",${name}`, `${base}/movie/${i}.m3u8`));
  [1, 2, 3].forEach((e) =>
    lines.push(`#EXTINF:-1 tvg-logo="${base}/poster/30.svg" group-title="Drama",Northern Line S01 E0${e}`, `${base}/series/${e}.m3u8`));
  return lines.join('\n');
}

export function devServer(): Plugin {
  return {
    name: 'zoooz-dev-server',
    configureServer(server) {
      server.middlewares.use('/__proxy', async (req, res) => {
        const target = new URL(req.url ?? '', 'http://localhost').searchParams.get('url') ?? '';
        if (!/^https?:\/\//i.test(target)) {
          res.statusCode = 400;
          return res.end();
        }
        try {
          const upstream = await fetch(target);
          res.statusCode = upstream.status;
          res.end(Buffer.from(await upstream.arrayBuffer()));
        } catch {
          res.statusCode = 502;
          res.end();
        }
      });

      server.middlewares.use('/mock', (req, res) => {
        const base = `http://${req.headers.host}/mock`;
        const url = new URL(req.url ?? '', base);
        const path = url.pathname;
        if (path === '/player_api.php') {
          res.setHeader('Content-Type', 'application/json');
          return res.end(JSON.stringify(api(url.searchParams, base)));
        }
        if (path === '/playlist.m3u') return res.end(playlist(base));
        const art = /^\/(poster|backdrop)\/(\d+)\.svg$/.exec(path);
        if (art) {
          const n = Number(art[2]);
          res.setHeader('Content-Type', 'image/svg+xml');
          return res.end(art[1] === 'poster' ? poster(n) : backdrop(n));
        }
        if (/^\/(live|movie|series)\/.*\.m3u8$/.test(path)) {
          res.statusCode = 302;
          res.setHeader('Location', SAMPLE);
          return res.end();
        }
        res.statusCode = 404;
        res.end();
      });
    },
  };
}
