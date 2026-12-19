// theme.jsx of the original: preferences (theme, accent, radius, compact, reduce motion) kept in storage, applied as tokens.
// The web sets CSS variables on <html>; here the resolved tokens come from this context.
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { load, save } from '../lib/storage';
import { ACCENTS, THEMES_PALETTE, alpha, mix, type Palette } from './tokens';

export const THEMES = ['light', 'dark', 'midnight', 'sepia', 'system'] as const;
export type ThemeName = (typeof THEMES)[number];

export interface Prefs {
  theme: ThemeName;
  accent: string | null;
  radius: number;
  compact: boolean;
  reduceMotion: boolean;
}

const DEFAULTS: Prefs = { theme: 'system', accent: null, radius: 14, compact: false, reduceMotion: false };

export interface Tokens {
  c: Palette;
  dark: boolean;
  accent: string;
  /** --accent-soft: color-mix(in srgb, var(--accent) 14%, transparent) */
  accentSoft: string;
  /** --accent-2: color-mix(in srgb, var(--accent) 60%, #ec4899) */
  accent2: string;
  radius: number;
  pad: number;
  gap: number;
}

interface Ctx extends Tokens {
  prefs: Prefs;
  set: (patch: Partial<Prefs>) => void;
  cycle: () => void;
  reset: () => void;
}

const ThemeCtx = createContext<Ctx | null>(null);

export function ThemeProvider({ children, defaultAccent = 'violet' }: { children: ReactNode; defaultAccent?: string }) {
  const [prefs, setPrefs] = useState<Prefs>(() => ({ ...DEFAULTS, accent: defaultAccent, ...load<Partial<Prefs>>('prefs', {}) }));
  const scheme = useColorScheme();

  useEffect(() => save('prefs', prefs), [prefs]);

  const value = useMemo<Ctx>(() => {
    const t = prefs.theme === 'system' ? (scheme === 'dark' ? 'dark' : 'light') : prefs.theme;
    const accent = ACCENTS[prefs.accent ?? ''] || ACCENTS[defaultAccent];
    const set = (patch: Partial<Prefs>) => setPrefs((p) => ({ ...p, ...patch }));
    return {
      c: THEMES_PALETTE[t],
      dark: t === 'dark' || t === 'midnight',
      accent,
      accentSoft: alpha(accent, 0.14),
      accent2: mix(accent, 0.6, '#ec4899'),
      radius: prefs.radius,
      // .compact { --pad: 14px; --gap: 12px }
      pad: prefs.compact ? 14 : 22,
      gap: prefs.compact ? 12 : 18,
      prefs,
      set,
      cycle: () => set({ theme: THEMES[(THEMES.indexOf(prefs.theme) + 1) % THEMES.length] }),
      reset: () => setPrefs({ ...DEFAULTS, accent: defaultAccent }),
    };
  }, [prefs, scheme, defaultAccent]);

  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}

export const useTheme = () => useContext(ThemeCtx) as Ctx;
