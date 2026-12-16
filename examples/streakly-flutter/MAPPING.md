# Streakly -> Flutter mapping

Original: [TanturliMatteo/streakly](https://github.com/TanturliMatteo/streakly) at
`06649b9d8825689981075a2c4b6c1f1d6608a83a` (MIT, Copyright (c) 2026 Matteo Tanturli; see `LICENSE-streakly`). The original
source is not changed. The only build-time difference is outside the source: its Release APK is built debuggable (a
Gradle init script, see the Compose example) so the seed hook can write app data with `adb shell run-as`; this port is
debuggable through a manifest attribute (`android-overlay/app/src/main/AndroidManifest.xml`). No images or other assets from the original are
used here; icons are system emoji. The port was written from the Compose port of the same app
([`examples/streakly-compose`](../streakly-compose)), which already encodes the RN layout decisions.

Build: `./build.sh` (needs the Flutter SDK; do not run it on a small machine) or the `Flutter build` GitHub workflow
(`gh workflow run flutter-build.yml -f project=examples/streakly-flutter`), which uploads `app-release.apk`,
`versions.txt` and `pubspec.lock`. Flutter 3.50.3, Dart 3.14.3, no packages beyond the SDK (`flutter_lints` for analysis).

## Files

| Original | Flutter |
|---|---|
| `src/constants/theme.ts`, `styles.ts` | `lib/theme.dart` |
| `src/lib/types.ts`, `dates.ts`, `habit-utils.ts` | `lib/model.dart` |
| `src/lib/habits-store.tsx`, `settings-store.tsx` | `lib/store.dart` (`ChangeNotifier`) |
| `src/app/_layout.tsx` | `lib/main.dart` (`WidgetsApp`, routes, slide transition, initial route) |
| `src/components/ui.tsx`, `screen.tsx` | `lib/ui.dart` (`Txt`, `Card`, `PageScroll`, buttons, `Segmented`, `RNSwitch`), `lib/screens.dart` (`PageShell`) |
| `src/app/index.tsx`, `progress-card.tsx`, `habit-card.tsx`, `day-colors.ts` | `lib/screens.dart` (`TodayScreen`, `ProgressCard`, `HabitCard`) |
| `src/components/settings-screen.tsx` | `lib/screens.dart` (`SettingsScreen`) |
| `src/components/habit-editor.tsx`, `habit-form.tsx` | `lib/screens.dart` (`HabitEditorScreen`) |
| `src/components/habit-detail.tsx`, `habit-charts.tsx` | `lib/screens.dart` (`HabitDetailScreen`, `WeeklyBars`, `HistoryCalendar`) |
| (Expo native modules) | `android-overlay/.../MainActivity.kt`: route intent extra, `metrics` and `filesDir` platform channels |

## Native modules

| Package | Replacement | Status |
|---|---|---|
| expo-router | SDK `Navigator` with `onGenerateRoute` and `onGenerateInitialRoutes` | ported |
| expo-sqlite/kv-store | `files/habits.json`, same JSON shape as `habits-app/v1` (path over a platform channel) | ported |
| react-native-reanimated, gesture-handler | `TweenAnimationBuilder`, `AnimatedSize`, `AnimatedPositioned`, `SlideTransition` | partly ported (stills are compared) |
| expo-notifications, expo-haptics, expo-splash-screen, expo-system-ui | none | not ported (UI only) |

## Layout rules used

- `Txt` (`lib/ui.dart`): font size rounded up to a whole device pixel, RN's line box from `Paint.fontMetricsInt`
  (platform channel), baseline placed where RN puts it, exact `lineHeight` boxes for glyph buttons, natural line for emoji.
- Yoga defaults made explicit: `Column(crossAxisAlignment: stretch)` in cards and pages.
- `tap(label: ...)`: RN Pressable label (child texts joined by ", ") on cards, segments, rows, icon cells, check button.
- Field box labelled with the placeholder (`Field` in `screens.dart`).
- `RNSwitch`: drawn like AppCompat's `SwitchCompat` (36 x 14 dp track, 20 dp thumb) because Flutter has no widget with that look.
- No minimum touch target (plain `GestureDetector`, no Material widgets).
- `SemanticsBinding.instance.ensureSemantics()` in `main()` so the accessibility tree is always built.

## Not ported / known differences

- Only the first viewport of each screen is compared; `/habit/h1` continues below the fold.
- Drag-to-reorder and swipe actions, confetti, the reminder time wheels, reminder scheduling, the splash overlay, haptics,
  dark mode (the board is light mode), the switch's off state (never in a first viewport).
- The device status bar shows the real clock: One UI ignored the demo-mode broadcasts. It is masked.
