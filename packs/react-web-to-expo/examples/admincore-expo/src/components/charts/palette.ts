import { accentPalettes } from '../../core/branding/palette';
import type { AccentId, ResolvedTheme } from '../../core/branding/palette';
const neutral = {
  light: {
    grid: '#e7e7eb',
    text: '#141414',
    muted: '#62626b',
    surface: '#ffffff',
    tooltip: '#171717',
    tooltipText: '#ffffff',
  },
  dark: {
    grid: '#282828',
    text: '#fafafa',
    muted: '#a6a6a6',
    surface: '#090909',
    tooltip: '#f5f5f5',
    tooltipText: '#111111',
  },
} as const;
export function chartPaletteFor(theme: ResolvedTheme, accent: AccentId) {
  const { primary, secondary } = accentPalettes[accent][theme];
  return { ...neutral[theme], primary, secondary };
}
