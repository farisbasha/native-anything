// Tailwind 4 tokens the original uses, resolved to the hex values the web tree lists (tw.01, tw.06).
// Light values are measured (web captures); dark values are Tailwind's dark: variants, not measured.
import { useAppStore } from './store';

export const tw = {
  white: '#ffffff',
  black: '#000000',
  slate50: '#f8fafc',
  slate100: '#f1f5f9',
  slate200: '#e2e8f0',
  slate300: '#cad5e2',
  slate400: '#90a1b9',
  slate500: '#62748e',
  slate600: '#45556c',
  slate700: '#314158',
  slate800: '#1d293d',
  slate900: '#0f172b',
  slate950: '#020618',
  indigo50: '#eef2ff',
  indigo400: '#7c86ff',
  indigo600: '#4f39f6',
  indigo700: '#432dd7',
  red50: '#fef2f2',
  red100: '#ffe2e2',
  red200: '#ffc9c9',
  red400: '#ff6467',
  red500: '#fb2c36',
  red600: '#e7000b',
  red700: '#c10007',
  orange100: '#ffedd4',
  orange700: '#ca3500',
  yellow100: '#fef9c2',
  yellow700: '#a65f00',
  green50: '#f0fdf4',
  green100: '#dbfce7',
  green600: '#00a63e',
  green700: '#008236',
  blue50: '#eff6ff',
  blue100: '#dbeafe',
  blue600: '#155dfc',
  blue700: '#1447e6',
  purple100: '#f3e8ff',
  purple700: '#8200db',
};

/** Semantic colours: the light column is what the captures show; the dark column follows the `dark:` classes. */
const light = {
  page: tw.slate50,
  surface: tw.white,
  header: 'rgba(255, 255, 255, 0.95)', // bg-white/95
  border: tw.slate200,
  divider: tw.slate100,
  heading: tw.slate900,
  strong: tw.slate800,
  body: tw.slate700,
  muted: tw.slate500,
  faint: tw.slate400,
  ghost: tw.slate600,
  chip: tw.slate100,
  input: tw.white,
  inputText: tw.slate900,
  navActiveBg: tw.indigo50,
  navActiveFg: tw.indigo700,
  tagBg: tw.indigo50,
  tagFg: tw.indigo600,
  statBg: tw.slate50,
};

const dark: typeof light = {
  page: tw.slate950,
  surface: tw.slate900,
  header: 'rgba(2, 6, 24, 0.95)',
  border: tw.slate800,
  divider: tw.slate800,
  heading: tw.slate100,
  strong: tw.slate200,
  body: tw.slate300,
  muted: tw.slate400,
  faint: tw.slate600,
  ghost: tw.slate400,
  chip: tw.slate800,
  input: tw.slate800,
  inputText: tw.slate100,
  navActiveBg: 'rgba(49, 44, 133, 0.3)',
  navActiveFg: tw.indigo400,
  tagBg: 'rgba(49, 44, 133, 0.2)',
  tagFg: tw.indigo400,
  statBg: 'rgba(29, 41, 61, 0.5)',
};

export type Palette = typeof light;

export function usePalette(): Palette {
  const theme = useAppStore((s) => s.theme);
  return theme === 'dark' ? dark : light;
}

/** Tailwind type steps: font size and line height together (tw.03). `text-[10px]` inherits the body's 1.5. */
export const type = {
  xs10: { fontSize: 10, lineHeight: 15 },
  xs: { fontSize: 12, lineHeight: 16 },
  sm: { fontSize: 14, lineHeight: 20 },
  base: { fontSize: 16, lineHeight: 24 },
  lg: { fontSize: 18, lineHeight: 28 },
  xl: { fontSize: 20, lineHeight: 28 },
  x3: { fontSize: 30, lineHeight: 36 },
} as const;
