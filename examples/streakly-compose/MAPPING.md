# Streakly -> Jetpack Compose mapping

Original: [TanturliMatteo/streakly](https://github.com/TanturliMatteo/streakly) at
`06649b9d8825689981075a2c4b6c1f1d6608a83a` (MIT, Copyright (c) 2026 Matteo Tanturli; see
`LICENSE-streakly`). The original source is not changed. The only build-time change is outside the
source: a Gradle init script that makes the Release APK debuggable (`snippets/debuggable-release.gradle`
in the pack), so the seed hook can write app data with `adb shell run-as`. No images or other assets
from the original are used here; icons are system emoji.

## Files

| Original | Compose |
|---|---|
| `src/constants/theme.ts`, `styles.ts` | `Theme.kt` |
| `src/lib/types.ts`, `dates.ts`, `habit-utils.ts` | `Model.kt` |
| `src/lib/habits-store.tsx`, `settings-store.tsx` | `Store.kt` |
| `src/app/_layout.tsx` | `MainActivity.kt` (`NavHost`, slide transitions, route extra) |
| `src/components/ui.tsx`, `screen.tsx` | `UI.kt`, `Screens.kt` (`PageShell`) |
| `src/app/index.tsx`, `progress-card.tsx`, `habit-card.tsx`, `day-colors.ts` | `Screens.kt` (`TodayScreen`, `ProgressCard`, `HabitCard`) |
| `src/components/settings-screen.tsx` | `Screens.kt` (`SettingsScreen`) |
| `src/components/habit-editor.tsx`, `habit-form.tsx` | `Screens.kt` (`HabitEditorScreen`) |
| `src/components/habit-detail.tsx`, `habit-charts.tsx` | `Screens.kt` (`HabitDetailScreen`, `WeeklyBars`, `HistoryCalendar`) |

## Native modules

| Package | Replacement | Status |
|---|---|---|
| expo-router | Navigation Compose (`NavHost`) | ported |
| expo-sqlite/kv-store | `files/habits.json`, same JSON shape as `habits-app/v1` | ported |
| react-native-reanimated, gesture-handler | Compose animation (`animate*AsState`, `AnimatedVisibility`, nav transitions) | partly ported (stills are compared) |
| expo-notifications | `NotificationManager` | not ported (UI only) |
| expo-haptics, expo-splash-screen, expo-system-ui | `LocalHapticFeedback`, splash API, window background | not ported |

## Layout rules used

- `Txt` (`UI.kt`): font size rounded up to a whole pixel, RN line box, exact `lineHeight` boxes for glyph buttons.
- `Modifier.tap(label = ...)`: RN Pressable label (child texts joined by ", ") on cards, segments, rows, icon cells, check button.
- Field box labelled with the placeholder (`Field` in `Screens.kt`).
- `RNSwitch` (hosted `SwitchCompat`) for Settings > Reminders.
- No minimum touch target (`AppTheme`).

## Calibrated offsets (measured on a Samsung Galaxy A22 5G, 2.8125 px per dp)

| Where | Value | Evidence (ink match, run -> run) |
|---|---|---|
| root `Density` x 0.9999 so x.5 px rounds down | all screens | Today 86.6% -> 97.6%, Settings 77.9% -> 83.3%, New 67.4% -> 75.9%, Habit 88.3% -> 91.2% (6 -> 7) |
| header row top padding +0.4 dp | pushed pages | Settings 83.3% -> 90.1%, New 75.9% -> 85.8%, Habit 91.2% -> 96.4% (7 -> 9) |
| switch thumb on `#008275` | Settings | measured from the RN capture, not derived |

Tried and reverted: 8.1 dp / 18.1 dp padding nudges (Today 97.6% -> 85.7%).

## Not ported / known differences

- Only the first viewport of each screen is compared; `/habit/h1` continues below the fold.
- Drag-to-reorder and swipe actions, confetti, the reminder time wheels, reminder scheduling, the splash
  overlay, haptics, dark mode (the board is light mode), the switch's off state (never in a first viewport).
- `Daily progress` (Today) and the habit detail info rows are `OFF` in the frame check: the RN label box is
  stretched (flex), the Compose box is not.
- The device status bar shows the real clock: One UI ignored the demo-mode broadcasts. It is masked.
