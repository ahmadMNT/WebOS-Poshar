/**
 * How the app looks: a theme (shapes, letters, layout; see themes.css), a color that tints it,
 * and dark or light. This file works out the stylesheet's color variables for the three together.
 * Colors ending in "rgb", and --glow and --corner, are "r,g,b" so the stylesheet can make them see-through.
 */
export const APPEARANCES = ['dark', 'light'] as const;
export type Appearance = (typeof APPEARANCES)[number];

export const COLORS = ['gold', 'red', 'blue', 'green'] as const;
export type ColorId = (typeof COLORS)[number];

export type ThemeId = 'classic' | 'press' | 'cinema' | 'royal' | 'aurora';

export interface Theme {
  id: ThemeId;
  /** The color it was designed in. Picking the theme picks this too. */
  color: ColorId;
  /** The tallest a card on Home can be: some themes give the picture on top more of the screen. */
  homeRoom: number;
  /** The tabs are icons down the side instead of words across the top. */
  sideTabs?: boolean;
}

export const THEMES: Theme[] = [
  { id: 'classic', color: 'gold', homeRoom: 490 },
  { id: 'press', color: 'red', homeRoom: 490 },
  { id: 'cinema', color: 'red', homeRoom: 440 },
  { id: 'royal', color: 'gold', homeRoom: 440 },
  { id: 'aurora', color: 'green', homeRoom: 454, sideTabs: true },
];

export const themeOf = (id: string): Theme => THEMES.find((theme) => theme.id === id) ?? THEMES[0];

/** The small circle beside each color's name in Settings. */
export const SWATCHES: Record<ColorId, string> = {
  gold: 'linear-gradient(135deg, #f7de92, #8d6626)',
  red: 'linear-gradient(135deg, #ff8d85, #a01525)',
  blue: 'linear-gradient(135deg, #9cc3ff, #1f4fae)',
  green: 'linear-gradient(135deg, #8debb8, #0f6a4a)',
};

interface Look {
  /** The highlight, from bright to deep. */
  g: [string, string, string];
  glow: string;
  bg: string;
  surface: string;
  raised: string;
  tint: string;
  panel: string;
  panelHi: string;
  text: string;
  textSoft: string;
  muted: string;
  /** Text on the highlight. */
  ink: string;
  /** For words, icons and lines in the theme's color, and text on top of it. */
  accent?: string;
  onAccent?: string;
  /** For the main button, and text on top of it. */
  fill?: string;
  onFill?: string;
  /** The light in the corners of the page. */
  corner?: string;
  corner2?: string;
}

/* ---------- Classic: the whole page takes on the color ---------- */

/** In light, every color has the same white pages; only the highlight differs. */
const WHITE = {
  bg: '255,255,255', surface: '255,255,255', raised: '255,255,255', tint: '25,25,40',
  panel: '#ffffff', panelHi: '#f0f0f3', text: '#15151b', textSoft: '#3c3c46', muted: '#6b6b76',
};

const CLASSIC: Record<ColorId, Record<Appearance, Look>> = {
  gold: {
    dark: {
      g: ['#f7de92', '#cfa64a', '#8d6626'], glow: '207,166,74',
      bg: '11,9,6', surface: '24,19,10', raised: '60,50,30', tint: '255,236,190',
      panel: '#1a150c', panelHi: '#2a2212', text: '#fbf6ea', textSoft: '#e6dcc6', muted: '#b5ab97', ink: '#1b1204',
    },
    light: { ...WHITE, g: ['#f4cf63', '#d19f22', '#8a6508'], glow: '209,159,34', ink: '#1b1204' },
  },
  red: {
    dark: {
      g: ['#ffb3ad', '#e0524f', '#8a1f2a'], glow: '224,82,79',
      bg: '19,5,8', surface: '40,11,17', raised: '94,28,38', tint: '255,196,192',
      panel: '#2a0c12', panelHi: '#45131c', text: '#fdf0ef', textSoft: '#f0d2d0', muted: '#c79a99', ink: '#2a0507',
    },
    light: { ...WHITE, g: ['#ee5a62', '#cf2b39', '#9d1422'], glow: '207,43,57', ink: '#ffffff' },
  },
  blue: {
    dark: {
      g: ['#b8d4ff', '#4f8ae6', '#1f428f'], glow: '79,138,230',
      bg: '5,9,23', surface: '10,19,46', raised: '26,48,104', tint: '192,216,255',
      panel: '#0c1736', panelHi: '#14275a', text: '#eff4fd', textSoft: '#d1def4', muted: '#97a9cc', ink: '#050d22',
    },
    light: { ...WHITE, g: ['#5f90f2', '#2f64d6', '#1d46a8'], glow: '47,100,214', ink: '#ffffff' },
  },
  green: {
    dark: {
      g: ['#a8f0cf', '#34b37e', '#0f6a4a'], glow: '52,179,126',
      bg: '3,16,12', surface: '6,34,24', raised: '16,80,56', tint: '186,255,222',
      panel: '#082319', panelHi: '#0e3a29', text: '#eefaf4', textSoft: '#cdeade', muted: '#8fb8a6', ink: '#04170f',
    },
    light: { ...WHITE, g: ['#2db07f', '#148a5e', '#0b5e40'], glow: '20,138,94', ink: '#ffffff' },
  },
};

/* ---------- Press: black, white and one color ---------- */

const PRESS_ACCENT: Record<ColorId, Record<Appearance, [accent: string, onAccent: string]>> = {
  gold: { dark: ['#f2b632', '#17130b'], light: ['#8a6200', '#ffffff'] },
  red: { dark: ['#ff4a36', '#ffffff'], light: ['#d92614', '#ffffff'] },
  blue: { dark: ['#5aa3ff', '#0b0b0c'], light: ['#1459c9', '#ffffff'] },
  green: { dark: ['#3fd07c', '#0b0b0c'], light: ['#0c7a41', '#ffffff'] },
};

function press(color: ColorId, appearance: Appearance): Look {
  const [accent, onAccent] = PRESS_ACCENT[color][appearance];
  return appearance === 'light'
    ? {
        g: ['#0d0d0e', '#0d0d0e', '#0d0d0e'], glow: '13,13,14', ink: '#ffffff', accent, onAccent,
        bg: '255,255,255', surface: '255,255,255', raised: '255,255,255', tint: '13,13,14',
        panel: '#f1f1f2', panelHi: '#e4e4e6', text: '#0d0d0e', textSoft: '#2c2c30', muted: '#63636a',
      }
    : {
        g: ['#ffffff', '#ffffff', '#ffffff'], glow: '255,255,255', ink: '#0d0d0e', accent, onAccent,
        bg: '13,13,14', surface: '13,13,14', raised: '13,13,14', tint: '255,255,255',
        panel: '#1c1c1e', panelHi: '#29292c', text: '#ffffff', textSoft: '#dcdcdf', muted: '#a0a0a6',
      };
}

/* ---------- Cinema: near black with a colored light ---------- */

const CINEMA: Record<ColorId, {
  g: [string, string, string]; deep: string; fill: string; onFill: string; glow: string; lightGlow: string;
  surface: string; raised: string; panel: string; panelHi: string; corner: string; corner2: string;
  lightBg: string; lightRaised: string; lightCorner: string;
}> = {
  gold: {
    g: ['#f0c35a', '#dcaa3e', '#a87918'], deep: '#80600f', fill: 'linear-gradient(180deg, #efc665, #b98426)', onFill: '#1b1204',
    glow: '233,189,85', lightGlow: '176,136,40', surface: '27,22,14', raised: '58,52,42', panel: '#1b160e', panelHi: '#332b1d',
    corner: '84,58,12', corner2: '44,31,10', lightBg: '252,249,243', lightRaised: '240,233,218', lightCorner: '250,236,202',
  },
  red: {
    g: ['#ff5965', '#f72135', '#c90515'], deep: '#c90515', fill: 'linear-gradient(180deg, #ee2a3c, #c90515)', onFill: '#ffffff',
    glow: '247,33,53', lightGlow: '201,5,21', surface: '28,16,24', raised: '58,46,54', panel: '#1c1018', panelHi: '#33222b',
    corner: '87,16,24', corner2: '44,13,22', lightBg: '251,247,248', lightRaised: '238,229,232', lightCorner: '255,223,226',
  },
  blue: {
    g: ['#6ea8ff', '#3f86f5', '#1a52c4'], deep: '#1459c9', fill: 'linear-gradient(180deg, #3478ea, #184fbe)', onFill: '#ffffff',
    glow: '63,134,245', lightGlow: '20,89,201', surface: '15,20,34', raised: '44,51,66', panel: '#0f1422', panelHi: '#202a40',
    corner: '16,42,94', corner2: '10,22,50', lightBg: '247,249,252', lightRaised: '228,233,242', lightCorner: '218,231,255',
  },
  green: {
    g: ['#4fd98d', '#27b068', '#0d7040'], deep: '#0d7a41', fill: 'linear-gradient(180deg, #1c9457, #0b6538)', onFill: '#ffffff',
    glow: '36,168,101', lightGlow: '13,122,65', surface: '13,25,19', raised: '42,55,48', panel: '#0d1913', panelHi: '#1d3127',
    corner: '10,70,42', corner2: '8,38,24', lightBg: '246,251,248', lightRaised: '227,238,231', lightCorner: '212,242,224',
  },
};

function cinema(color: ColorId, appearance: Appearance): Look {
  const c = CINEMA[color];
  const { fill, onFill } = c;
  return appearance === 'light'
    ? {
        g: [c.deep, c.deep, c.deep], glow: c.lightGlow, ink: '#ffffff', accent: c.deep, fill, onFill, corner: c.lightCorner, corner2: c.lightBg,
        bg: c.lightBg, surface: '255,255,255', raised: c.lightRaised, tint: '36,20,30',
        panel: '#ffffff', panelHi: `rgb(${c.lightRaised})`, text: '#18121a', textSoft: '#40363f', muted: '#6f646d',
      }
    : {
        g: c.g, glow: c.glow, ink: '#0d0a0c', accent: c.g[0], fill, onFill, corner: c.corner, corner2: c.corner2,
        bg: '9,9,13', surface: c.surface, raised: c.raised, tint: '251,235,240',
        panel: c.panel, panelHi: c.panelHi, text: '#fbf9fa', textSoft: '#dcd6dc', muted: '#b3acb5',
      };
}

/* ---------- Royal: black and cream with a warm light in the corners ---------- */

const ROYAL: Record<ColorId, {
  g: [string, string, string]; deep: [string, string]; accent: string; fill: string; ink: string; glow: string;
  corner: string; corner2: string; lightCorner: string;
}> = {
  gold: {
    g: ['#f5dc8a', '#cfaa4f', '#93702a'], deep: ['#a67f22', '#80600f'], accent: '#e2bf66', ink: '#17130b',
    fill: 'linear-gradient(160deg, #f0d483, #b88f38)', glow: '207,170,79', corner: '150,112,34', corner2: '120,90,30', lightCorner: '226,191,102',
  },
  red: {
    g: ['#ffb9b0', '#dc4a40', '#8f2420'], deep: ['#b8332a', '#9c2720'], accent: '#ff8478', ink: '#1c0504',
    fill: 'linear-gradient(160deg, #f27468, #c8443b)', glow: '220,74,64', corner: '140,42,38', corner2: '110,36,32', lightCorner: '238,170,160',
  },
  blue: {
    g: ['#c3dbff', '#6a9deb', '#2a5596'], deep: ['#2a62bf', '#1f55b0'], accent: '#8fbaff', ink: '#081226',
    fill: 'linear-gradient(160deg, #a9caff, #5a8fe0)', glow: '106,157,235', corner: '36,74,146', corner2: '30,60,118', lightCorner: '160,192,240',
  },
  green: {
    g: ['#b5f0d0', '#55b987', '#1f6a46'], deep: ['#1f7d50', '#14683f'], accent: '#7fdcac', ink: '#06170e',
    fill: 'linear-gradient(160deg, #98e6bd, #3f9f70)', glow: '85,185,135', corner: '26,104,68', corner2: '22,84,56', lightCorner: '150,215,180',
  },
};

function royal(color: ColorId, appearance: Appearance): Look {
  const c = ROYAL[color];
  const { fill, glow } = c;
  return appearance === 'light'
    ? {
        g: [c.g[1], c.deep[0], c.deep[1]], glow, ink: c.ink, accent: c.deep[1], onAccent: '#fffdf6', fill, onFill: c.ink, corner: c.lightCorner, corner2: '253,247,232',
        bg: '253,247,232', surface: '255,253,246', raised: '240,229,201', tint: '62,46,10',
        panel: '#fffdf6', panelHi: '#f1e6c9', text: '#17130b', textSoft: '#453a22', muted: '#746647',
      }
    : {
        g: c.g, glow, ink: c.ink, accent: c.accent, fill, onFill: c.ink, corner: c.corner, corner2: c.corner2,
        bg: '10,9,7', surface: '23,21,16', raised: '48,44,34', tint: '255,248,231',
        panel: '#1a1813', panelHi: '#2b2820', text: '#fff8e7', textSoft: '#ded5c0', muted: '#aba189',
      };
}

/* ---------- Aurora: warm black, white frames and a little color ---------- */

const AURORA: Record<ColorId, { accent: string; deep: string; glow: string; corner: string; lightCorner: string }> = {
  gold: { accent: '#f0c35a', deep: '#80600f', glow: '240,195,90', corner: '110,82,26', lightCorner: '250,226,165' },
  red: { accent: '#ff7d74', deep: '#b3261e', glow: '255,125,116', corner: '118,32,34', lightCorner: '255,205,200' },
  blue: { accent: '#78b2ff', deep: '#1459c9', glow: '120,178,255', corner: '28,64,126', lightCorner: '196,219,255' },
  green: { accent: '#62e59a', deep: '#14713f', glow: '98,229,154', corner: '35,104,60', lightCorner: '196,240,213' },
};

function aurora(color: ColorId, appearance: Appearance): Look {
  const c = AURORA[color];
  return appearance === 'light'
    ? {
        g: ['#0b0a08', c.deep, c.deep], glow: c.glow, ink: '#ffffff', accent: c.deep, corner: c.lightCorner,
        bg: '244,246,244', surface: '255,255,255', raised: '216,220,216', tint: '16,24,18',
        panel: '#ffffff', panelHi: '#e1e6e1', text: '#0b0a08', textSoft: '#30352f', muted: '#5d625d',
      }
    : {
        g: ['#ffffff', c.accent, c.deep], glow: c.glow, ink: '#0b0a08', accent: c.accent, corner: c.corner,
        bg: '8,7,5', surface: '26,25,24', raised: '70,70,70', tint: '255,255,255',
        panel: '#1a1918', panelHi: '#2c2b2a', text: '#ffffff', textSoft: '#dededb', muted: '#a9a8a4',
      };
}

const LOOKS: Record<ThemeId, (color: ColorId, appearance: Appearance) => Look> = {
  classic: (color, appearance) => CLASSIC[color][appearance],
  press, cinema, royal, aurora,
};

/** The stylesheet's color variables for a theme in one color, dark or light. */
export function themeVariables(theme: ThemeId, color: ColorId, appearance: Appearance): Record<string, string> {
  const look = LOOKS[theme](color, appearance);
  return {
    '--g1': look.g[0],
    '--g2': look.g[1],
    '--g3': look.g[2],
    '--glow': look.glow,
    '--bg-rgb': look.bg,
    '--surface-rgb': look.surface,
    '--raised-rgb': look.raised,
    '--tint-rgb': look.tint,
    '--panel': look.panel,
    '--panel-hi': look.panelHi,
    '--text': look.text,
    '--text-soft': look.textSoft,
    '--muted': look.muted,
    '--ink': look.ink,
    '--accent': look.accent ?? look.g[0],
    '--on-accent': look.onAccent ?? look.ink,
    '--fill': look.fill ?? look.g[1],
    '--on-fill': look.onFill ?? look.ink,
    '--corner': look.corner ?? look.bg,
    '--corner2': look.corner2 ?? look.bg,
  };
}

/** The theme and color as saved. Older versions had only colors, kept as the theme, and called three of them something else. */
export function savedLook(saved: { theme?: unknown; color?: unknown }): { theme: ThemeId; color: ColorId } {
  const old: Record<string, ColorId> = { gold: 'gold', ruby: 'red', sapphire: 'blue', emerald: 'green' };
  const theme = themeOf(String(saved.theme));
  const color = COLORS.find((c) => c === saved.color) ?? old[String(saved.theme)] ?? theme.color;
  return { theme: theme.id, color };
}

export function applyTheme(theme: ThemeId, color: ColorId, appearance: Appearance) {
  const root = document.documentElement;
  const variables = themeVariables(theme, color, appearance);
  Object.keys(variables).forEach((name) => root.style.setProperty(name, variables[name]));
  root.setAttribute('data-theme', theme);
  document.getElementById('stage')?.classList.toggle('themed', theme !== 'classic');
  root.classList.toggle('light', appearance === 'light');
}
