// Material 3 text styles (Typography.englishLike2021, Roboto on Android) as React Native text.
// Flutter's TextStyle(height: 1.43) is a multiple of the font size with the extra leading split evenly (leadingDistribution: even);
// React Native's CustomLineHeightSpan does the same with a whole-pixel line box, so the helper below asks for the pixel box
// Flutter's fractional one rounds to (React Native ceils a pixel line box, hence the 0.01 px margin).
import type { ReactNode } from 'react';
import { PixelRatio, Text, type TextProps, type TextStyle } from 'react-native';

export type Role =
  | 'headlineMedium'
  | 'headlineSmall'
  | 'titleLarge'
  | 'titleMedium'
  | 'titleSmall'
  | 'labelLarge'
  | 'labelMedium'
  | 'labelSmall'
  | 'bodyLarge'
  | 'bodyMedium'
  | 'bodySmall';

interface Spec {
  size: number;
  weight: TextStyle['fontWeight'];
  spacing: number;
  height: number;
}

// fontSize, weight, letterSpacing, height: packages/flutter/lib/src/material/typography.dart (3.50.3)
export const roles: Record<Role, Spec> = {
  headlineMedium: { size: 28, weight: '400', spacing: 0, height: 1.29 },
  headlineSmall: { size: 24, weight: '400', spacing: 0, height: 1.33 },
  titleLarge: { size: 22, weight: '400', spacing: 0, height: 1.27 },
  titleMedium: { size: 16, weight: '500', spacing: 0.15, height: 1.5 },
  titleSmall: { size: 14, weight: '500', spacing: 0.1, height: 1.43 },
  labelLarge: { size: 14, weight: '500', spacing: 0.1, height: 1.43 },
  labelMedium: { size: 12, weight: '500', spacing: 0.5, height: 1.33 },
  labelSmall: { size: 11, weight: '500', spacing: 0.5, height: 1.45 },
  bodyLarge: { size: 16, weight: '400', spacing: 0.5, height: 1.5 },
  bodyMedium: { size: 14, weight: '400', spacing: 0.25, height: 1.43 },
  bodySmall: { size: 12, weight: '400', spacing: 0.4, height: 1.33 },
};

const ratio = PixelRatio.get();

/** Line box in dp for a Flutter line of `dp` (fractional): the same number of whole pixels, rounded the Flutter way. */
export const lineBox = (dp: number): number => (Math.round(dp * ratio) - 0.01) / ratio;

export function textStyle(role: Role, color: string, extra?: { weight?: TextStyle['fontWeight']; strike?: boolean }): TextStyle {
  const r = roles[role];
  return {
    color,
    fontSize: r.size,
    fontWeight: extra?.weight ?? r.weight,
    letterSpacing: r.spacing,
    lineHeight: lineBox(r.size * r.height),
    includeFontPadding: false,
    textDecorationLine: extra?.strike ? 'line-through' : 'none',
  };
}

interface TxtProps extends Omit<TextProps, 'style'> {
  role: Role;
  color: string;
  weight?: TextStyle['fontWeight'];
  strike?: boolean;
  style?: TextStyle;
  children?: ReactNode;
}

export function Txt({ role, color, weight, strike, style, children, ...rest }: TxtProps) {
  return (
    <Text allowFontScaling={false} {...rest} style={[textStyle(role, color, { weight, strike }), style]}>
      {children}
    </Text>
  );
}
