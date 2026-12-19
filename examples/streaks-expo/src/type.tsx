// Material 3 text styles (Typography.englishLike2021, Roboto on Android) as React Native text.
// Flutter's TextStyle(height: 1.43) is a multiple of the font size with the extra leading split evenly (leadingDistribution: even);
// React Native's CustomLineHeightSpan does the same with a whole-pixel line box, so the helper below asks for the pixel box
// Flutter's fractional one rounds to (React Native ceils a pixel line box, hence the 0.01 px margin).
import { type ReactNode, useState } from 'react';
import { PixelRatio, Platform, Text, type TextProps, type TextStyle, View } from 'react-native';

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

// iOS: React Native draws the system font through TextKit, which applies SF's size-dependent tracking (the font's `trak` table, track 0);
// Flutter draws it through Skia, which turns tracking off (SkCTFontCreateExactCopy sets NSCTFontUnscaledTrackingAttribute = 0). React
// Native's letterSpacing becomes NSKernAttributeName, which CoreText ADDS to that tracking (measured with CoreText on macOS's SF: width
// grows by exactly kern x characters, pair kerning kept), but a kern of exactly 0 turns pair kerning off. So the port asks for Flutter's
// letterSpacing minus the tracking iOS would add, never exactly 0. Table: SFUI.ttf `trak` of the iOS 26.5 runtime, font units of 2048 at
// each point size, linear between sizes (scripts/ios-font-metrics.py prints it in every iOS proof run).
const SF_TRAK: [number, number][] = [
  [6, 82], [9, 38], [10, 24], [11, 12], [12, 0], [13, -12], [14, -22], [15, -32], [16, -40], [17, -52], [20, -46], [22, -24],
  [24, 6], [28, 28], [32, 26], [36, 21], [50, 14], [64, 7], [80, 0],
];

export function sfTracking(size: number): number {
  const t = SF_TRAK;
  if (size <= t[0][0]) return (t[0][1] / 2048) * size;
  for (let i = 1; i < t.length; i++) {
    if (size <= t[i][0]) {
      const [s0, u0] = t[i - 1];
      const [s1, u1] = t[i];
      return ((u0 + ((u1 - u0) * (size - s0)) / (s1 - s0)) / 2048) * size;
    }
  }
  return 0;
}

/** The letterSpacing to give React Native so the text is spaced like Flutter's (iOS only; elsewhere the spacing as is). */
export function flutterSpacing(spacing: number, size: number): number {
  if (Platform.OS !== 'ios') return spacing;
  const v = spacing - sfTracking(size);
  return v === 0 ? 1e-4 : v;
}

// iOS: which SF face Flutter draws. Typography.material2021(platform: iOS) gives headline and titleLarge the CupertinoSystemDisplay family
// (material/typography.dart). The engine registers that family as MatchSystemUIFont(weight, 29) (txt/platform_mac.mm,
// kSFProDisplayBreakPoint): the system font created at 29 pt with a `wght` variation of the weight (780 stands for w800, 810 for w900;
// 400 adds none). Skia copies it to every size with the base font's optical size (SkCTFontCreateExactCopy: the base's optical-size
// attribute is `auto`, so CTFontGetSize = 29). Native text would get the optical size of its own point size, so the port asks for opsz 29
// and Flutter's `wght` through React Native's documented `fontVariationSettings` (applied as kCTFontVariationAttribute, RCTFontUtils.mm).
// Text-face roles need nothing: they are 11 to 16 pt, and SF's opsz axis starts at 17 (fvar of SFUI.ttf, iOS 26.5), so both sides clamp to
// 17. Measured with CoreText on macOS's SF (examples/streaks-expo/probe/opsz): this gives Flutter's glyph advances plus the size's `trak`
// tracking, which flutterSpacing already takes away.
const DISPLAY_ROLES: ReadonlySet<Role> = new Set<Role>(['headlineMedium', 'headlineSmall', 'titleLarge']);
const DISPLAY_WGHT: Record<string, number> = { '800': 780, '900': 810 };

function displayFace(role: Role, weight: TextStyle['fontWeight']): { fontVariationSettings?: string } {
  if (Platform.OS !== 'ios' || !DISPLAY_ROLES.has(role)) return {};
  const w = String(weight ?? '400');
  const wght = DISPLAY_WGHT[w] ?? Number(w);
  return { fontVariationSettings: wght === 400 || !Number.isFinite(wght) ? "'opsz' 29" : `'opsz' 29, 'wght' ${wght}` };
}

/** Line box in dp for a Flutter line of `dp` (fractional): the same number of whole pixels, rounded the Flutter way. */
export const lineBox = (dp: number): number => (Math.round(dp * ratio) - 0.01) / ratio;

export function textStyle(role: Role, color: string, extra?: { weight?: TextStyle['fontWeight'] }): TextStyle {
  const r = roles[role];
  return {
    color,
    fontSize: r.size,
    fontWeight: extra?.weight ?? r.weight,
    ...displayFace(role, extra?.weight ?? r.weight),
    letterSpacing: flutterSpacing(r.spacing, r.size),
    lineHeight: lineBox(r.size * r.height),
    includeFontPadding: false,
    // Flutter's box is the fractional size * height; letting the view take that height keeps the layout sums the same as Flutter's
    // (React Native would otherwise round every line up to a whole pixel and the error would add up down the screen).
    // iOS: a minimum, so a text Flutter wraps (StatTile's "Current streak") can take its second line; one line keeps the fractional box.
    ...(Platform.OS === 'ios' ? { minHeight: r.size * r.height } : { height: r.size * r.height }),
  };
}

interface TxtProps extends Omit<TextProps, 'style' | 'role'> {
  v: Role;
  color: string;
  weight?: TextStyle['fontWeight'];
  /** Flutter's TextDecoration.lineThrough: Roboto's strikeout (0.25 em above the baseline, 0.0488 em thick) in the decoration colour. */
  strike?: string;
  style?: TextStyle;
  children?: ReactNode;
}

export function Txt({ v, color, weight, strike, style, children, ...rest }: TxtProps) {
  const [w, setW] = useState(0);
  const [metrics, setMetrics] = useState<{ ascender: number; descender: number } | null>(null);
  const r = roles[v];
  const text = (
    <Text
      allowFontScaling={false}
      {...rest}
      onTextLayout={
        strike
          ? (e) => {
              const line = e.nativeEvent.lines[0];
              setW(line?.width ?? 0);
              if (line) setMetrics({ ascender: line.ascender, descender: Math.abs(line.descender) });
            }
          : rest.onTextLayout
      }
      style={[textStyle(v, color, { weight }), style]}
    >
      {children}
    </Text>
  );
  if (!strike) return text;
  if (Platform.OS === 'ios') {
    // iOS (SkParagraph on CoreText, Decorations.cpp + SkScalerContext_mac_ct.cpp at Flutter 3.50.3's Skia): the bar's CENTRE is the baseline
    // minus the raw OS/2 yStrikeoutPosition, its height the raw OS/2 yStrikeoutSize, both of the system font file (default instance, so
    // they do not follow weight or optical size). SFUI.ttf of the iOS 26.5 runtime: 620 and 120 of 2048 units
    // (scripts/ios-font-metrics.py, printed by the iOS proof workflow). The baseline is Flutter's even-leading one,
    // (box - (ascent + descent)) / 2 + ascent, with this platform's font metrics as React Native reports them.
    const asc = metrics?.ascender ?? 0;
    const desc = metrics?.descender ?? 0;
    const baseline = (r.size * r.height - (asc + desc)) / 2 + asc;
    return (
      <View style={{ alignSelf: 'flex-start' }}>
        {text}
        {w > 0 && metrics && (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 0,
              width: w,
              // draw_line_as_rect (Decorations.cpp) fills y +- thickness / 2 around y = baseline - strikeout position: centred, not hanging
              top: baseline - (620 / 2048) * r.size - (120 / 2048) * r.size * 0.5,
              height: (120 / 2048) * r.size,
              backgroundColor: strike,
            }}
          />
        )}
      </View>
    );
  }
  // Android, Roboto: ascent 1900/2048, descent 500/2048 em; Flutter puts the baseline at (box - (ascent + descent)) / 2 + ascent (even leading)
  const asc = 0.927734375 * r.size;
  const desc = 0.244140625 * r.size;
  const baseline = (r.size * r.height - (asc + desc)) / 2 + asc;
  const thick = 0.048828125 * r.size;
  return (
    <View style={{ alignSelf: 'flex-start' }}>
      {text}
      {w > 0 && (
        <View
          pointerEvents="none"
          style={{ position: 'absolute', left: 0, width: w, top: baseline - 0.25 * r.size - thick / 2 + 2 / PixelRatio.get(), height: thick, backgroundColor: strike }}
        />
      )}
    </View>
  );
}
