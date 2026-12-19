// Design tokens of base.css (`:root` and the [data-theme] blocks) and the accents of theme.jsx, as numbers (1 CSS px = 1 dp).
export const ACCENTS: Record<string, string> = {
  violet: '#7c3aed',
  ocean: '#0ea5e9',
  emerald: '#10b981',
  sunset: '#f97316',
  rose: '#e11d48',
  gold: '#d4a017',
};

export interface Palette {
  bg: string;
  bg2: string;
  surface: string;
  surface2: string;
  text: string;
  muted: string;
  border: string;
}

export const THEMES_PALETTE: Record<'light' | 'dark' | 'midnight' | 'sepia', Palette> = {
  light: { bg: '#f5f6fb', bg2: '#eceef7', surface: '#ffffff', surface2: '#f8f9fd', text: '#171a2b', muted: '#6b7088', border: '#e3e5f0' },
  dark: { bg: '#0f1117', bg2: '#151823', surface: '#181b26', surface2: '#1f2330', text: '#e8eaf3', muted: '#9096ad', border: '#2a2f3e' },
  midnight: { bg: '#070b1d', bg2: '#0c1230', surface: '#0f1736', surface2: '#152048', text: '#e6ecff', muted: '#8d9bd0', border: '#1f2c5c' },
  sepia: { bg: '#f4ecdf', bg2: '#ece1cf', surface: '#fbf6ee', surface2: '#f5ede0', text: '#3b2f22', muted: '#85715a', border: '#e2d4bd' },
};

export const GOOD = '#10b981';
export const WARN = '#f59e0b';
export const BAD = '#ef4444';
export const INFO = '#3b82f6';

const rgb = (hex: string) => {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
};
const hex2 = (n: number) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0');

/** `color-mix(in srgb, X p%, transparent)`: X at alpha p (CSS keeps the colour and scales the alpha). */
export const alpha = (hex: string, a: number) => {
  const [r, g, b] = rgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
};

/** `color-mix(in srgb, A p%, B)` of two opaque colours. */
export const mix = (a: string, p: number, b: string) => {
  const x = rgb(a);
  const y = rgb(b);
  return '#' + [0, 1, 2].map((i) => hex2(x[i] * p + y[i] * (1 - p))).join('');
};

/** CSS `linear-gradient(<angle>deg, ...)` as start and end points in the box (unit square) for expo-linear-gradient. */
export const angle = (deg: number) => {
  const r = (deg * Math.PI) / 180;
  const sx = Math.sin(r) / 2;
  const sy = Math.cos(r) / 2;
  return { start: { x: 0.5 - sx, y: 0.5 + sy }, end: { x: 0.5 + sx, y: 0.5 - sy } };
};
