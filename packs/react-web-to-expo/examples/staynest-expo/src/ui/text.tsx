// Text with the original's font: Plus Jakarta Sans 400 to 800 (index.html loads these from Google Fonts). Android picks a face by
// family name, so each weight is its own family; the numeric weight is kept on the style too, as the web's computed style has it.
import { Text, StyleSheet, type TextProps, type TextStyle } from 'react-native';
import { useTheme } from './theme';

export const FAMILY: Record<string, string> = {
  '400': 'PlusJakartaSans_400Regular',
  '500': 'PlusJakartaSans_500Medium',
  '600': 'PlusJakartaSans_600SemiBold',
  '700': 'PlusJakartaSans_700Bold',
  '800': 'PlusJakartaSans_800ExtraBold',
};

export type Weight = '400' | '500' | '600' | '700' | '800';

/** fontFamily and fontWeight for a weight. */
export const font = (w: Weight = '400'): TextStyle => ({ fontFamily: FAMILY[w], fontWeight: w });

/** fontSize and lineHeight (line-height as a multiple, layout.03). The body is 15px / 1.5. */
export const size = (fs: number, lh = 1.5): TextStyle => ({ fontSize: fs, lineHeight: fs * lh });

type Props = TextProps & { color?: string };

/** A text of its own (a block, or a flex item). Default: 15px, line-height 1.5, weight 400, the theme's text colour. */
export function T({ style, color, ...rest }: Props) {
  const { c } = useTheme();
  const flat = StyleSheet.flatten(style) ?? {};
  const fs = flat.fontSize ?? 15;
  const w = String(flat.fontWeight ?? '400') as Weight;
  return (
    <Text
      {...rest}
      style={[{ fontSize: 15, lineHeight: fs * 1.5, color: c.text }, color ? { color } : null, style, { fontFamily: FAMILY[w] ?? FAMILY['400'], fontWeight: w }]}
    />
  );
}

/** A nested run inside a T (an inline element): only what it sets itself; the family follows its weight when it has one. */
export function S({ style, color, ...rest }: Props) {
  const flat = StyleSheet.flatten(style) ?? {};
  const w = flat.fontWeight != null ? (String(flat.fontWeight) as Weight) : null;
  return <Text {...rest} style={[color ? { color } : null, style, w ? { fontFamily: FAMILY[w] ?? FAMILY['400'], fontWeight: w } : null]} />;
}
