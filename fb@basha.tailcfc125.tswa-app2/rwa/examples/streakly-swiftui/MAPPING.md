# Streakly -> SwiftUI mapping

Original: [TanturliMatteo/streakly](https://github.com/TanturliMatteo/streakly) at
`06649b9d8825689981075a2c4b6c1f1d6608a83a` (MIT, Copyright (c) 2026 Matteo Tanturli; see
`LICENSE-streakly`). Only local change to the original: `ios.bundleIdentifier` in `app.json`
(needed by `expo prebuild`). No images or other assets from the original are used here; icons
are system emoji.

## Files

| Original | SwiftUI |
|---|---|
| `src/constants/theme.ts`, `styles.ts` | `Sources/Theme.swift` |
| `src/lib/types.ts`, `dates.ts`, `habit-utils.ts`, `habits-store.tsx` | `Sources/Model.swift` |
| `src/app/_layout.tsx` | `Sources/App.swift` (`Router`, `NavigationStack`) |
| `src/components/ui.tsx`, `screen.tsx` | `Sources/UI.swift` |
| `src/app/index.tsx`, `progress-card.tsx`, `habit-card.tsx`, `day-colors.ts` | `Sources/TodayScreen.swift` |
| `src/components/settings-screen.tsx` | `Sources/SettingsScreen.swift` |
| `src/components/habit-editor.tsx`, `habit-form.tsx` | `Sources/HabitEditorScreen.swift` |
| `src/components/habit-detail.tsx`, `habit-charts.tsx` | `Sources/HabitDetailScreen.swift` |
| (layout helpers) | `Sources/RNLayout.swift` (same as the skill snippet) |

## Native modules

| Package | Replacement | Status |
|---|---|---|
| expo-router | `NavigationStack` + `Route` enum | ported |
| expo-sqlite/kv-store | `Documents/habits.json`, same JSON shape as `habits-app/v1` | ported |
| react-native-reanimated, gesture-handler | SwiftUI animations / gestures | not ported (stills only) |
| expo-notifications | `UserNotifications` | not ported (UI only) |
| expo-haptics, expo-splash-screen, expo-system-ui | `.sensoryFeedback`, launch screen, window background | not ported |

## Layout rules used

- `RNText` with `lineHeight` for glyph buttons (back `‹`, `⚙︎`, `+`, `✓`).
- `RNText` for emoji (bubbles and icon grid) so their boxes measure like RN.
- `RNTextInput` for the name and description fields (padded box = the field).
- `.compositingGroup()` before the rest-day card opacity.
- Explicit habit-card accessibility label joining its texts (RN Pressable behaviour).
- Empty header right slot keeps 40 pt (`ZStack` with a clear 40 pt view).
- `rnRound` for weekly bar heights.

## Calibrated offsets

| Where | Offset | Evidence |
|---|---|---|
| `RNSwitch` (Settings, form) | x -2, y -10/3 pt | settings #1 ink 89.3% (toggle cluster 1,061 px²) -> #2 98.7% |
| Icon grid emoji, 22 pt | x -1/3 pt (`rnEmojiOffset`) | new #4 ink 94.9% -> #5 99.8% |

## Not ported / known differences

- Only the first viewport of each screen is compared; `/habit/h1` continues below the fold
  (rest of the calendar, legend, hint).
- Habit list drag-to-reorder and swipe actions, confetti, reminder time wheels and scheduling,
  the splash overlay, dark mode (the board is light mode).
