// Port of src/theme.jsx and the design tokens of src/base.css (":root" and the [data-theme] blocks). Every number below
// is the source's: CSS px = dp (stack.05), rem = 16 (layout.02), color-mix(in srgb, ...) computed per channel like the browser.
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme, type TextStyle } from 'react-native';
import { load, save } from './storage';

export const THEMES = ['light', 'dark', 'midnight', 'sepia', 'system'] as const;
export type ThemeName = (typeof THEMES)[number];
export const ACCENTS: Record<string, string> = {
  violet: '#7c3aed',
  ocean: '#0ea5e9',
  emerald: '#10b981',
  sunset: '#f97316',
  rose: '#e11d48',
  gold: '#d4a017',
};

type Rgba = [number, number, number, number];
function parse(c: string): Rgba {
  if (c === 'transparent') return [0, 0, 0, 0];
  const m = c.match(/^rgba?\(([^)]+)\)$/);
  if (m) {
    const p = m[1].split(',').map((x) => parseFloat(x));
    return [p[0], p[1], p[2], p[3] ?? 1];
  }
  const h = c.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), 1];
}
/** CSS color-mix(in srgb, a p%, b): premultiplied interpolation, as the spec and Chrome do. */
export function mix(a: string, p: number, b: string): string {
  const A = parse(a);
  const B = parse(b);
  const w = p / 100;
  const alpha = A[3] * w + B[3] * (1 - w);
  if (alpha === 0) return 'rgba(0, 0, 0, 0)';
  const ch = (i: number) => Math.round((A[i] * A[3] * w + B[i] * B[3] * (1 - w)) / alpha);
  const al = Math.round(alpha * 1000) / 1000;
  return al >= 1 ? `rgb(${ch(0)}, ${ch(1)}, ${ch(2)})` : `rgba(${ch(0)}, ${ch(1)}, ${ch(2)}, ${al})`;
}

const BASE = {
  light: { bg: '#f5f6fb', bg2: '#eceef7', surface: '#ffffff', surface2: '#f8f9fd', text: '#171a2b', muted: '#6b7088', border: '#e3e5f0' },
  dark: { bg: '#0f1117', bg2: '#151823', surface: '#181b26', surface2: '#1f2330', text: '#e8eaf3', muted: '#9096ad', border: '#2a2f3e' },
  midnight: { bg: '#070b1d', bg2: '#0c1230', surface: '#0f1736', surface2: '#152048', text: '#e6ecff', muted: '#8d9bd0', border: '#1f2c5c' },
  sepia: { bg: '#f4ecdf', bg2: '#ece1cf', surface: '#fbf6ee', surface2: '#f5ede0', text: '#3b2f22', muted: '#85715a', border: '#e2d4bd' },
};

export function tokens(theme: keyof typeof BASE, accent: string, radius: number, compact: boolean) {
  const b = BASE[theme];
  return {
    ...b,
    dark: theme === 'dark' || theme === 'midnight',
    accent,
    radius,
    good: '#10b981',
    warn: '#f59e0b',
    bad: '#ef4444',
    info: '#3b82f6',
    accentSoft: mix(accent, 14, 'transparent'),
    accent2: mix(accent, 60, '#ec4899'),
    pad: compact ? 14 : 22,
    gap: compact ? 12 : 18,
  };
}
export type Tokens = ReturnType<typeof tokens>;

type Prefs = { theme: ThemeName; accent: string; radius: number; compact: boolean; reduceMotion: boolean };
const DEFAULTS: Prefs = { theme: 'system', accent: 'violet', radius: 14, compact: false, reduceMotion: false };

type Ctx = { prefs: Prefs; set: (p: Partial<Prefs>) => void; cycle: () => void; reset: () => void; t: Tokens };
const ThemeCtx = createContext<Ctx | null>(null);

export function ThemeProvider({ children, defaultAccent = 'violet' }: { children: ReactNode; defaultAccent?: string }) {
  const [prefs, setPrefs] = useState<Prefs>(() => ({ ...DEFAULTS, accent: defaultAccent, ...load<Partial<Prefs>>('prefs', {}) }));
  const scheme = useColorScheme();
  useEffect(() => save('prefs', prefs), [prefs]);
  const resolved = prefs.theme === 'system' ? (scheme === 'dark' ? 'dark' : 'light') : prefs.theme;
  const t = useMemo(
    () => tokens(resolved, ACCENTS[prefs.accent] || ACCENTS[defaultAccent], prefs.radius, prefs.compact),
    [resolved, prefs.accent, prefs.radius, prefs.compact, defaultAccent],
  );
  const set = (patch: Partial<Prefs>) => setPrefs((p) => ({ ...p, ...patch }));
  const cycle = () => set({ theme: THEMES[(THEMES.indexOf(prefs.theme) + 1) % THEMES.length] });
  const reset = () => setPrefs({ ...DEFAULTS, accent: defaultAccent });
  return <ThemeCtx.Provider value={{ prefs, set, cycle, reset, t }}>{children}</ThemeCtx.Provider>;
}

export const useTheme = () => useContext(ThemeCtx)!;
export const useT = () => useContext(ThemeCtx)!.t;

// Type: body is 'Plus Jakarta Sans' 15px / 1.5 (base.css "body"); the faces are the ones index.html loads (400 to 800).
export const FACE: Record<number, string> = {
  400: 'PlusJakartaSans_400Regular',
  500: 'PlusJakartaSans_500Medium',
  600: 'PlusJakartaSans_600SemiBold',
  700: 'PlusJakartaSans_700Bold',
  800: 'PlusJakartaSans_800ExtraBold',
};
/** One text style: size in dp, weight, line height as a factor of the size (layout.03; 0 = `normal`, the font's own), letter spacing in em (text.08). */
export function font(size: number, weight: 400 | 500 | 600 | 700 | 800 = 400, lh = 1.5, em = 0): TextStyle {
  return {
    fontFamily: FACE[weight],
    fontWeight: String(weight) as TextStyle['fontWeight'],
    fontSize: size,
    ...(lh ? { lineHeight: size * lh } : null),
    ...(em ? { letterSpacing: size * em } : null),
  };
}
/** The UA style sheet gives <button> 13.3333px (font: -webkit-small-control) when the class does not set `font: inherit`. */
export const BUTTON_FONT = 13.3333;
/** `font-size: smaller` is 1/1.2 of the parent (CSS Fonts 4, the step between absolute sizes Chrome uses). */
export const SMALLER = 1 / 1.2;
