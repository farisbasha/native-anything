// Material 3 colour roles of the original: ColorScheme.fromSeed(seedColor: 0xFFF59E0B) (tonal spot), light and dark.
// Values come from @material/material-color-utilities (SchemeTonalSpot, the algorithm behind Flutter's fromSeed) and are
// checked against pixels of the running original (see MAPPING.md, "Colour tokens").
import { useColorScheme } from 'react-native';

export interface Colors {
  primary: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  secondaryContainer: string;
  onSecondaryContainer: string;
  surface: string;
  onSurface: string;
  onSurfaceVariant: string;
  outline: string;
  outlineVariant: string;
  surfaceContainerLow: string;
  surfaceContainerHigh: string;
  surfaceContainer: string;
  surfaceContainerHighest: string;
  shadow: string;
  scrim: string;
}

const light: Colors = {
  primary: '#825513',
  onPrimary: '#FFFFFF',
  primaryContainer: '#FFDDB8',
  onPrimaryContainer: '#653E00',
  secondaryContainer: '#FCDDBD',
  onSecondaryContainer: '#57432B',
  surface: '#FFF8F4',
  onSurface: '#211A13',
  onSurfaceVariant: '#504539',
  outline: '#827568',
  outlineVariant: '#D4C4B5',
  surfaceContainerLow: '#FFF1E5',
  surfaceContainerHigh: '#F3E6DA',
  surfaceContainer: '#F9ECE0',
  surfaceContainerHighest: '#EEE0D4',
  shadow: '#000000',
  scrim: '#000000',
};

const dark: Colors = {
  primary: '#F8BB71',
  onPrimary: '#472A00',
  primaryContainer: '#653E00',
  onPrimaryContainer: '#FFDDB8',
  secondaryContainer: '#57432B',
  onSecondaryContainer: '#FCDDBD',
  surface: '#18120C',
  onSurface: '#EEE0D4',
  onSurfaceVariant: '#D4C4B5',
  outline: '#9C8E80',
  outlineVariant: '#504539',
  surfaceContainerLow: '#211A13',
  surfaceContainerHigh: '#302921',
  surfaceContainer: '#251E17',
  surfaceContainerHighest: '#3B332B',
  shadow: '#000000',
  scrim: '#000000',
};

export const useColors = (): Colors => (useColorScheme() === 'dark' ? dark : light);

/** AppTheme.palette of the original: the colours a habit can use. */
export const palette = ['#F59E0B', '#EF4444', '#10B981', '#3B82F6', '#8B5CF6', '#EC4899'];

/** Color.withValues(alpha:) over a #RRGGBB hex. */
export const withAlpha = (hex: string, alpha: number): string => {
  const a = Math.round(alpha * 255);
  return `${hex}${a.toString(16).padStart(2, '0').toUpperCase()}`;
};

/** Color.alphaBlend(foreground, background): an #AARRGGBB foreground over an opaque #RRGGBB background, as Flutter composes it. */
export const alphaBlend = (argb: string, background: string): string => {
  const a = Number.parseInt(argb.slice(1, 3), 16) / 255;
  const ch = (hex: string, i: number) => Number.parseInt(hex.slice(i, i + 2), 16);
  const out = [0, 1, 2].map((k) => Math.round(ch(argb, 3 + 2 * k) * a + ch(background, 1 + 2 * k) * (1 - a)));
  return `#${out.map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
};
