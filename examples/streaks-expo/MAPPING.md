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

## Measured nudges (rule 9 there)

Sub-dp `translate` corrections on the Today screen (all in `app/(tabs)/index.tsx` and `LargeAppBar`; px at 2.625 px/dp): ring percentage (-1, -2 px), streak line text (-1, +1) and fire icon (0, +2), day numbers (0, +1), tile content (-1 px, -1 px), summary title (-2, -2 px), summary
message (-2, +1 px), large title (-1, +2 px), strike line (+2 px). The cause of the 1 to 2 px offsets was not found.

## Screens and what is not covered

`today`, `stats`, `habit` are proved. The `new` sheet (modal bottom sheet with a text field and chips) is in the config
but is **not tuned and fails**: its original capture has a blinking caret and the port's sheet layout (chips, field,
buttons) is a first draft. It is left out of the proof run and of any claim.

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
