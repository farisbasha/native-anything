// Port of src/styles/tokens.css and the accent palette (tw.01-style token file: one place for every resolved number).
// Every value below is read from the original's CSS; the comment names the rule it comes from.
import { accentPalettes } from './core/branding/palette';
import type { AccentId, ResolvedTheme } from './core/branding/palette';

export interface Colors {
  bg: string;
  surface: string;
  chrome: string;
  surfaceAlt: string;
  text: string;
  muted: string;
  border: string;
  accent: string;
  accentHover: string;
  accentSoft: string;
  accentText: string;
  chartSecondary: string;
  brandBg: string;
  green: string;
  greenSoft: string;
  red: string;
  redSoft: string;
  /** `.primary` text: #fff, `:root[data-theme='dark'] .primary { color: #111111 }` */
  onPrimary: string;
}

// tokens.css :root and :root[data-theme='dark']
const base: Record<ResolvedTheme, Omit<Colors, 'accent' | 'accentHover' | 'accentSoft' | 'accentText' | 'chartSecondary' | 'brandBg'>> = {
  light: {
    bg: '#fafafa',
    surface: '#ffffff',
    chrome: '#ffffff',
    surfaceAlt: '#f4f4f5',
    text: '#141414',
    muted: '#62626b',
    border: '#e3e3e7',
    green: '#16754b',
    greenSoft: '#e7f6ed',
    red: '#b33d49',
    redSoft: '#fff0f0',
    onPrimary: '#ffffff',
  },
  dark: {
    bg: '#000000',
    chrome: '#000000',
    surface: '#090909',
    surfaceAlt: '#141414',
    text: '#fafafa',
    muted: '#a6a6a6',
    border: '#282828',
    green: '#75d7a2',
    greenSoft: '#10271b',
    red: '#f49ba4',
    redSoft: '#321b20',
    onPrimary: '#111111',
  },
};

/** BrandingProvider: accentTokens(accent, theme) overrides --accent* and --brand-bg (core/branding/palette.ts). */
export function colorsFor(theme: ResolvedTheme, accent: AccentId): Colors {
  const a = accentPalettes[accent][theme];
  return {
    ...base[theme],
    accent: a.primary,
    accentHover: a.hover,
    accentSoft: a.soft,
    accentText: a.text,
    chartSecondary: a.secondary,
    brandBg: accentPalettes[accent].light.primary,
  };
}

/** `--radius: 12px` */
export const RADIUS = 12;
/** `--header: 64px` */
export const HEADER = 64;
/** `.danger { background: #b33d49 }` (a literal, not a token) */
export const DANGER = '#b33d49';
/** `.modal::backdrop { background: #0009 }` and `.mobile-scrim { background: #0009 }` */
export const SCRIM = 'rgba(0, 0, 0, 0.6)';

/**
 * body { font-size: 14px; line-height: 1.5 }. A unitless line-height is inherited as a factor, so every text that does not set
 * its own is 1.5 x its font size (layout.03: React Native needs the absolute number).
 */
export const font = (size: number, factor = 1.5) => ({ fontSize: size, lineHeight: size * factor });

/**
 * CSS weights the original uses that React Native cannot express (550, 650): Android accepts only the hundreds.
 * No rule in the pack for these (PORT-LOG.md, gaps); the nearest lower hundred keeps 650 semibold and 550 medium.
 */
export const W = {
  400: '400',
  550: '500',
  600: '600',
  650: '600',
  700: '700',
} as const;
