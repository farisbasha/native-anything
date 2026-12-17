// Design tokens of the original (src/styles/app.css, `:root` and `[data-theme="dark"]`), with the names the web code uses
// (tw.01 applied to plain CSS: one token file with the resolved numbers). Colours with an alpha keep it (tw.06).
import { Platform, type TextStyle } from 'react-native';

export interface Theme {
  dark: boolean;
  bg: string;
  surface: string;
  surface2: string;
  border: string;
  borderStrong: string;
  text: string;
  textMuted: string;
  textFaint: string;
  primary: string;
  primaryDark: string;
  primaryInk: string;
  primaryLight: string;
  accent: string;
  accentSoft: string;
  success: string;
  successLight: string;
  warn: string;
  warnLight: string;
  danger: string;
  dangerLight: string;
  info: string;
  infoLight: string;
  // component colours that app.css sets outside the variables (light value, then the [data-theme="dark"] override)
  pillBg: string;
  pillBorder: string;
  pillFg: string;
  markBg: string;
  markFg: string;
  navLink: string;
  navActiveBg: string;
  navActiveFg: string;
  navBadgeBg: string;
  navBadgeActiveBg: string;
  ctaBg: string;
  ctaFg: string;
  pageTitle: string;
  pageIconBg: string;
  pageIconBorder: string;
  pageIconFg: string;
  pageSubtitle: string;
  heroGhostBg: string;
  heroGhostBorder: string;
  heroGhostFg: string;
  heroBorder: string;
  heroColors: [string, string, ...string[]];
  heroStops: [number, number, ...number[]];
  heroAngle: number;
  avatarBg: string;
  avatarFg: string;
}

export const light: Theme = {
  dark: false,
  bg: '#f6f5fa',
  surface: '#ffffff',
  surface2: '#f4f2f8',
  border: 'rgba(11, 11, 13, 0.09)',
  borderStrong: 'rgba(11, 11, 13, 0.18)',
  text: '#0b0b0d',
  textMuted: '#55555e',
  textFaint: '#8c8c96',
  primary: '#0e0e10',
  primaryDark: '#000000',
  primaryInk: '#ffffff',
  primaryLight: '#ece7f9',
  accent: '#7457b8',
  accentSoft: '#dcd3f4',
  success: '#15803d',
  successLight: '#dcfce7',
  warn: '#b45309',
  warnLight: '#fef3c7',
  danger: '#b91c1c',
  dangerLight: '#fee2e2',
  info: '#1d4ed8',
  infoLight: '#dbeafe',
  pillBg: 'rgba(255, 255, 255, 0.94)',
  pillBorder: 'rgba(11, 11, 13, 0.08)',
  pillFg: '#0b0b0d',
  markBg: '#0e0e10',
  markFg: '#ffffff',
  navLink: '#4a4a52',
  navActiveBg: '#0e0e10',
  navActiveFg: '#ffffff',
  navBadgeBg: 'rgba(11, 11, 13, 0.07)',
  navBadgeActiveBg: 'rgba(255, 255, 255, 0.22)',
  ctaBg: '#0e0e10',
  ctaFg: '#ffffff',
  pageTitle: '#0b0b0d',
  pageIconBg: 'rgba(255, 255, 255, 0.85)',
  pageIconBorder: 'rgba(11, 11, 13, 0.08)',
  pageIconFg: '#0b0b0d',
  pageSubtitle: '#2f2d38',
  heroGhostBg: 'rgba(255, 255, 255, 0.88)',
  heroGhostBorder: 'rgba(11, 11, 13, 0.14)',
  heroGhostFg: '#0b0b0d',
  heroBorder: 'rgba(116, 87, 184, 0.22)',
  // `linear-gradient(125deg, #9883d8 0%, #cfc3f1 42%, #ece7fa 76%, #f5f2fc 100%)`, the base layer of .orbid-hero-band
  heroColors: ['#9883d8', '#cfc3f1', '#ece7fa', '#f5f2fc'],
  heroStops: [0, 0.42, 0.76, 1],
  heroAngle: 125,
  avatarBg: '#c9bfb2',
  avatarFg: '#0b0b0d',
};

export const dark: Theme = {
  ...light,
  dark: true,
  bg: '#070709',
  surface: '#0e1015',
  surface2: '#151821',
  border: 'rgba(255, 255, 255, 0.09)',
  borderStrong: 'rgba(255, 255, 255, 0.18)',
  text: '#ffffff',
  textMuted: '#b4bcc4',
  textFaint: '#7a838e',
  primary: '#ffffff',
  primaryDark: '#e6e6eb',
  primaryInk: '#0b0b0d',
  primaryLight: 'rgba(255, 255, 255, 0.1)',
  accent: '#b7a2f0',
  accentSoft: 'rgba(116, 87, 184, 0.28)',
  success: '#4ade80',
  successLight: 'rgba(34, 197, 94, 0.16)',
  warn: '#fbbf24',
  warnLight: 'rgba(245, 158, 11, 0.16)',
  danger: '#f87171',
  dangerLight: 'rgba(239, 68, 68, 0.16)',
  info: '#60a5fa',
  infoLight: 'rgba(59, 130, 246, 0.16)',
  pillBg: 'rgba(16, 18, 24, 0.88)',
  pillBorder: 'rgba(255, 255, 255, 0.12)',
  pillFg: '#ffffff',
  markBg: '#ffffff',
  markFg: '#0b0b0d',
  navLink: '#b4bcc4',
  navActiveBg: '#ffffff',
  navActiveFg: '#0b0b0d',
  navBadgeBg: 'rgba(255, 255, 255, 0.12)',
  navBadgeActiveBg: 'rgba(11, 11, 13, 0.14)',
  ctaBg: '#ffffff',
  ctaFg: '#0b0b0d',
  pageTitle: '#ffffff',
  pageIconBg: 'rgba(15, 16, 22, 0.72)',
  pageIconBorder: 'rgba(255, 255, 255, 0.16)',
  pageIconFg: '#ffffff',
  pageSubtitle: 'rgba(255, 255, 255, 0.82)',
  heroGhostBg: 'rgba(14, 16, 21, 0.72)',
  heroGhostBorder: 'rgba(255, 255, 255, 0.22)',
  heroGhostFg: '#ffffff',
  heroBorder: 'rgba(226, 114, 59, 0.28)',
  heroColors: ['#1b0905', '#5e220f', '#a7431e'],
  heroStops: [0, 0.48, 1],
  heroAngle: 130,
  avatarBg: '#2c2724',
  avatarFg: '#f3ede6',
};

// --- type ---------------------------------------------------------------------------------------------------------
// `--font: 'Inter', ...` and `--font-serif: 'Instrument Serif', ...`. The faces are bundled by the expo-font config plugin
// (app.json) from @expo-google-fonts, under one family each so `fontWeight` / `fontStyle` pick the file.
export const SANS = Platform.select({ ios: 'Inter', default: 'Inter' });
export const SERIF = Platform.select({ ios: 'Instrument Serif', default: 'InstrumentSerif' });

/** Body text: `font-size: 13.5px; line-height: 1.5` on body. */
export const BASE = 13.5;

/**
 * `line-height: normal` for Inter, as Chrome draws it: the font's ascent and descent (hhea 1984 and 494 of 2048 units,
 * read from Inter_400Regular.ttf of @expo-google-fonts/inter) each rounded to whole px. Buttons, inputs, selects and
 * textareas get `line-height: normal` from the user-agent `font` shorthand (the app's CSS sets only family and size).
 */
export function normalLine(size: number): number {
  return Math.round((size * 1984) / 2048) + Math.round((size * 494) / 2048);
}

type Weight = 400 | 500 | 600 | 700 | 800;

/** One text style: size, weight, line height (a factor, or 'normal'), and the CSS letter-spacing in em (text.08). */
export function font(
  size: number,
  weight: Weight = 400,
  lh: number | 'normal' = 1.5,
  opts: { serif?: boolean; italic?: boolean; em?: number; upper?: boolean } = {},
): TextStyle {
  return {
    fontFamily: opts.serif ? SERIF : SANS,
    fontSize: size,
    fontWeight: String(weight) as TextStyle['fontWeight'],
    lineHeight: lh === 'normal' ? normalLine(size) : size * lh,
    includeFontPadding: false,
    ...(opts.italic ? { fontStyle: 'italic' as const } : {}),
    ...(opts.em ? { letterSpacing: size * opts.em } : {}),
    ...(opts.upper ? { textTransform: 'uppercase' as const } : {}),
  };
}

// Radii: --radius 14, --radius-sm 8, --radius-pill 10.
export const R = { card: 14, sm: 8, pill: 10 };
