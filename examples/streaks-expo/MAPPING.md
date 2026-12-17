# Streaks: Flutter original to Expo port

Original: [lenivalestevao/flutter-habit-tracker](https://github.com/lenivalestevao/flutter-habit-tracker) at
`1a7bcfa0fa31cff26c418ca500bbabf6fb692652` (MIT, copy in `LICENSE-original`). Material 3, no packages, in-memory data
seeded from the clock. Port: Expo SDK 58, expo-router, react-native-svg.

## What the original needs to be measured

`original/original.patch` makes three changes. None changes how a screen looks.

1. A route hook: `AppShell(initialRoute)` reads the launch route (`stats`, `habit/<id>`, `new`) so the driver can open a
   screen with a VIEW intent. `build-original.sh` adds the intent filter and a `MainActivity` that passes the intent URI
   as the engine's initial route.
2. `SemanticsBinding.instance.ensureSemantics()` so the accessibility tree exists without a screen reader.
3. `import 'package:flutter/cupertino.dart' show CupertinoPageTransitionsBuilder;` because Flutter 3.50 no longer
   re-exports Cupertino from `material.dart`.

## Widget mapping

| Flutter | Expo |
|---|---|
| `ColorScheme.fromSeed(0xFFF59E0B)` | `src/theme.ts`, tokens computed with material-color-utilities 0.3.0 and checked against capture pixels |
| `SliverAppBar.large` | `LargeAppBar`: 152 dp plus the top inset, title bottom padding 28 |
| `NavigationBar` | `NavigationBar`: 68 dp, 64x32 pill indicator, `labelMedium` labels |
| `FloatingActionButton.extended` | `ExtendedFab`, fitted elevation shadow |
| `Card` + `ListTile`-like tile | `Card`, `HabitTile` |
| `CircularProgressIndicator`-style ring, heat map, bars | `charts.tsx` on `react-native-svg` |
| `Icons.*_rounded` | SVG paths from `@mui/icons-material` |
| `TextDecoration.lineThrough` | overlay `View`, see `packs/flutter-to-expo/mappings/measured-on-emulator.md` |

General rules found here are in [`measured-on-emulator.md`](../../packs/flutter-to-expo/mappings/measured-on-emulator.md).

## The Yoga rounding rule and the nudges left

The 1 px offsets on Today had a cause for most of the screen: Yoga rounds every nested offset to whole pixels, Flutter does not
(`packs/flutter-to-expo/mappings/measured-on-emulator.md`, rule 9). `src/fx.ts` computes the dp translation per node from its chain of
offsets: Card `shift([20])`, tile icon `within([20], [14])`, tile text column `within([20], [76])`, streak line `within([20, 76], [20], true)`,
summary ring `within([20], [20])` and text column `within([20], [132])`. A run with the rule alone for x (no hand nudges) put the tile icon,
tile titles, ring and ring text at 0 px.

What the rule does not explain stays as hand-measured nudges, **cause not found**, all in px at 2.625 px/dp: the large title (-1, +2), summary
title (-1, -2) and message (-1, +1), the streak line (a further -2 in x and +1 in y), the ring percentage (0, -2), the fire icon (0, +2),
the day numbers (0, +1), the tile content vertically (0, -1) and the name field hint on the sheet (-2, -2). The vertical ones probably have the
same rounding cause, but their chains (heights of fractional text lines) were not computed.

## The New habit sheet

Measured on the capture and matched: 48 dp tap targets around the chips (37.7 dp high, not 32), the chip widths (avatar disc 20.2 dp, gap 8,
right padding 16.7 selected and 15.7 unselected), the selected chip's disc (#A7937F) with Flutter's checkmark, three equal 48 dp segments whose
dividers sit at the capture's positions, the Material 3 barrier (black at 54 %), a primary caret and a 48 dp "Dismiss" target for the drag handle.
**Focused text field:** the Flutter original starts no keyboard on the emulator (hardware keyboard on); React Native does and Android adds a
24 dp IME bar, which moves the sheet. The proof build (`build.sh` sets `EXPO_PUBLIC_RWA_PROOF=1`) does not show the keyboard on focus. The product
build is unchanged. The blinking caret is in the noise floor measurement.

## Screens

`today`, `stats`, `habit` and `new` all pass: see `packs/flutter-to-expo/proof/README.md` for the numbers.

## Run it

```sh
gh workflow run android-proof.yml \
  -f config=examples/streaks-expo/rewrite-anything.config.json \
  -f from_framework=flutter -f to_framework=react-native-expo \
  -f original_build='bash examples/streaks-expo/original/build-original.sh "$ORIG_OUT"' \
  -f source_repo=https://github.com/lenivalestevao/flutter-habit-tracker \
  -f source_sha=1a7bcfa0fa31cff26c418ca500bbabf6fb692652 \
  -f env_prefix=ORIGINAL -f screens='today stats habit' -f noise_floor=true
```
