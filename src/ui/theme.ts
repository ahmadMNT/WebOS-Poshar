/**
 * A theme colors the whole app: the highlight and also the backgrounds, panels and text.
 * Each id is also the word for the color's name. Colors ending in "rgb" are "r,g,b"
 * so the stylesheet can make them see-through.
 */
export const THEMES = [
  {
    id: 'gold',
    colors: ['#f7de92', '#cfa64a', '#8d6626'], glow: '207,166,74',
    bgRgb: '11,9,6', surfaceRgb: '24,19,10', raisedRgb: '60,50,30', tintRgb: '255,236,190',
    panel: '#1a150c', panelHi: '#2a2212', text: '#fbf6ea', textSoft: '#e6dcc6', muted: '#b5ab97', ink: '#1b1204',
  },
  {
    id: 'ruby',
    colors: ['#ffb3ad', '#e0524f', '#8a1f2a'], glow: '224,82,79',
    bgRgb: '19,5,8', surfaceRgb: '40,11,17', raisedRgb: '94,28,38', tintRgb: '255,196,192',
    panel: '#2a0c12', panelHi: '#45131c', text: '#fdf0ef', textSoft: '#f0d2d0', muted: '#c79a99', ink: '#2a0507',
  },
  {
    id: 'emerald',
    colors: ['#a8f0cf', '#34b37e', '#0f6a4a'], glow: '52,179,126',
    bgRgb: '3,16,12', surfaceRgb: '6,34,24', raisedRgb: '16,80,56', tintRgb: '186,255,222',
    panel: '#082319', panelHi: '#0e3a29', text: '#eefaf4', textSoft: '#cdeade', muted: '#8fb8a6', ink: '#04170f',
  },
  {
    id: 'sapphire',
    colors: ['#b8d4ff', '#4f8ae6', '#1f428f'], glow: '79,138,230',
    bgRgb: '5,9,23', surfaceRgb: '10,19,46', raisedRgb: '26,48,104', tintRgb: '192,216,255',
    panel: '#0c1736', panelHi: '#14275a', text: '#eff4fd', textSoft: '#d1def4', muted: '#97a9cc', ink: '#050d22',
  },
] as const;

export function applyTheme(id: string) {
  const theme = THEMES.find((t) => t.id === id) ?? THEMES[0];
  const style = document.documentElement.style;
  theme.colors.forEach((color, i) => style.setProperty(`--g${i + 1}`, color));
  const variables: Record<string, string> = {
    '--glow': theme.glow,
    '--bg-rgb': theme.bgRgb,
    '--surface-rgb': theme.surfaceRgb,
    '--raised-rgb': theme.raisedRgb,
    '--tint-rgb': theme.tintRgb,
    '--panel': theme.panel,
    '--panel-hi': theme.panelHi,
    '--text': theme.text,
    '--text-soft': theme.textSoft,
    '--muted': theme.muted,
    '--ink': theme.ink,
  };
  Object.keys(variables).forEach((name) => style.setProperty(name, variables[name]));
}
