/**
 * A theme colors the whole app: the highlight and also the backgrounds, panels and text.
 * It comes in dark (the default) and light.
 * Each id is also the word for the color's name. Colors ending in "rgb" are "r,g,b"
 * so the stylesheet can make them see-through.
 */
export const APPEARANCES = ['dark', 'light'] as const;
export type Appearance = (typeof APPEARANCES)[number];

/** In light, every color has the same white pages; only the highlight differs. */
const WHITE = {
  bgRgb: '255,255,255', surfaceRgb: '255,255,255', raisedRgb: '255,255,255', tintRgb: '25,25,40',
  panel: '#ffffff', panelHi: '#f0f0f3', text: '#15151b', textSoft: '#3c3c46', muted: '#6b6b76',
};

export const THEMES = [
  {
    id: 'gold',
    colors: ['#f7de92', '#cfa64a', '#8d6626'], glow: '207,166,74',
    bgRgb: '11,9,6', surfaceRgb: '24,19,10', raisedRgb: '60,50,30', tintRgb: '255,236,190',
    panel: '#1a150c', panelHi: '#2a2212', text: '#fbf6ea', textSoft: '#e6dcc6', muted: '#b5ab97', ink: '#1b1204',
    light: { colors: ['#f4cf63', '#d19f22', '#8a6508'], glow: '209,159,34', ink: '#1b1204' },
  },
  {
    id: 'ruby',
    colors: ['#ffb3ad', '#e0524f', '#8a1f2a'], glow: '224,82,79',
    bgRgb: '19,5,8', surfaceRgb: '40,11,17', raisedRgb: '94,28,38', tintRgb: '255,196,192',
    panel: '#2a0c12', panelHi: '#45131c', text: '#fdf0ef', textSoft: '#f0d2d0', muted: '#c79a99', ink: '#2a0507',
    light: { colors: ['#ee5a62', '#cf2b39', '#9d1422'], glow: '207,43,57', ink: '#ffffff' },
  },
  {
    id: 'emerald',
    colors: ['#a8f0cf', '#34b37e', '#0f6a4a'], glow: '52,179,126',
    bgRgb: '3,16,12', surfaceRgb: '6,34,24', raisedRgb: '16,80,56', tintRgb: '186,255,222',
    panel: '#082319', panelHi: '#0e3a29', text: '#eefaf4', textSoft: '#cdeade', muted: '#8fb8a6', ink: '#04170f',
    light: { colors: ['#2db07f', '#148a5e', '#0b5e40'], glow: '20,138,94', ink: '#ffffff' },
  },
  {
    id: 'sapphire',
    colors: ['#b8d4ff', '#4f8ae6', '#1f428f'], glow: '79,138,230',
    bgRgb: '5,9,23', surfaceRgb: '10,19,46', raisedRgb: '26,48,104', tintRgb: '192,216,255',
    panel: '#0c1736', panelHi: '#14275a', text: '#eff4fd', textSoft: '#d1def4', muted: '#97a9cc', ink: '#050d22',
    light: { colors: ['#5f90f2', '#2f64d6', '#1d46a8'], glow: '47,100,214', ink: '#ffffff' },
  },
] as const;

/** The stylesheet's color variables for one color in dark or light. */
export function themeVariables(id: string, appearance: Appearance): Record<string, string> {
  const theme = THEMES.find((t) => t.id === id) ?? THEMES[0];
  const look = appearance === 'light' ? { ...theme, ...WHITE, ...theme.light } : theme;
  return {
    '--g1': look.colors[0],
    '--g2': look.colors[1],
    '--g3': look.colors[2],
    '--glow': look.glow,
    '--bg-rgb': look.bgRgb,
    '--surface-rgb': look.surfaceRgb,
    '--raised-rgb': look.raisedRgb,
    '--tint-rgb': look.tintRgb,
    '--panel': look.panel,
    '--panel-hi': look.panelHi,
    '--text': look.text,
    '--text-soft': look.textSoft,
    '--muted': look.muted,
    '--ink': look.ink,
  };
}

export function applyTheme(id: string, appearance: Appearance) {
  const root = document.documentElement;
  const variables = themeVariables(id, appearance);
  Object.keys(variables).forEach((name) => root.style.setProperty(name, variables[name]));
  root.classList.toggle('light', appearance === 'light');
}
