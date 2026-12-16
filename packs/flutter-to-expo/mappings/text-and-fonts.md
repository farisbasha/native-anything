# Text and fonts: Flutter to React Native

Evidence: the measured Expo-to-Flutter direction ([`expo-to-flutter/mappings/text-and-fonts.md`](../../expo-to-flutter/mappings/text-and-fonts.md)); upstream docs per row. Not measured with a Flutter original yet.

| Flutter | React Native | Why / trap |
|---|---|---|
| `TextStyle(fontSize: 15)` (logical px = dp) | `fontSize: 15` (sp) | The same number, but RN rounds the size up to a whole device pixel and Flutter does not. At 2.8125 px/dp, 15 dp is 42.19 px: RN draws 43 px. |
| `fontWeight: FontWeight.w600` | `fontWeight: '600'` | Numeric strings in RN. On a variable system font both reach the same weight; on a static one the nearest weight is used. |
| `height: 1.4` (a multiple of the size) | `lineHeight: 1.4 * fontSize` (an absolute number) | Flutter's multiple applies to the font size; RN's is dp. |
| no `height` | no `lineHeight` | Flutter's natural line is the font's ascent plus descent; RN's is Android's `fontMetricsInt` bottom minus top (taller, includes font padding). Expect a text box a few px different and a baseline offset. |
| `letterSpacing` (logical px) | `letterSpacing` (dp) | Same unit. |
| `fontFeatures: [FontFeature.tabularFigures()]` | `fontVariant: ['tabular-nums']` | |
| `TextOverflow.ellipsis`, `maxLines` | `numberOfLines` (ellipsizes by default at the tail) | |
| `TextAlign.center` | `textAlign: 'center'` | A Flutter `Text` is as wide as its text unless stretched; an RN `Text` in a column is as wide as the column (see `layout-rules.md`). |
| `textScaler` | `allowFontScaling`, `maxFontSizeMultiplier` | Both follow the system font scale. |
| bundled font in `pubspec.yaml` | `useFonts` (`expo-font`) | One entry per weight and style on both sides. |
| `Text` with emoji | `Text` with emoji | Fallback glyphs grow the line in both. |
