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
| (RN's layout engine and text path) | `RNLayout.kt`, `RNText.kt`, `RNTextInput.kt` (copies of the pack snippets) |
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

- `RNView` (`RNLayout.kt`, from the pack's `snippets/RNLayout.kt`): every container. Float sizes in px, offsets snapped
  the way Yoga snaps them (round half up; text offsets down), margins, `flex`, `shrink`, `gap`, `wrap`, scroll.
- `RNText` (`RNText.kt`): every text, drawn from `StaticLayout` with the paint flags and line-height span of React Native.
- `RNTextInput` (`RNTextInput.kt`): the two fields, a platform `EditText`.
- `Modifier.tap(label = ...)`: RN Pressable label (child texts joined by ", ") on cards, segments, rows, icon cells,
  check button, the Edit button.
- Field box labelled with the placeholder (`Field` in `Screens.kt`).
- `RNSwitch` (hosted `SwitchCompat`) for Settings > Reminders.
- No minimum touch target (`AppTheme`).
- Insets: the root `RNView` of a page takes `rnStatusBarTop()` as top padding, like RN's `useSafeAreaInsets()`.

## Constants that are not derived

| Where | Value | Evidence |
|---|---|---|
| switch thumb on `#008275` | Settings, `RNSwitch` | measured from the RN capture; the RN app's AppCompat accent (`#009688`) shaded by the thumb drawable. The same theme drew a white thumb here (Settings ink 99.5% -> 96.2%), so it is set explicitly |

Retired in the 16 Dec rewrite (they were device-specific hacks for the missing float layout): root `Density x 0.9999`,
`+0.4 dp` above the header row, the `8.1 dp` / `18.1 dp` nudges, the forced line boxes for emoji, `Modifier.size`/`padding`
based layout. How and why: the pack's [layout-rules.md](../../packs/expo-to-compose/mappings/layout-rules.md).

## Not ported / known differences

- Only the first viewport of each screen is compared; `/habit/h1` continues below the fold.
- Drag-to-reorder and swipe actions, confetti, the reminder time wheels, reminder scheduling, the splash
  overlay, haptics, dark mode (the board is light mode), the switch's off state (never in a first viewport).
- The device status bar shows the real clock: One UI ignored the demo-mode broadcasts. It is masked.
