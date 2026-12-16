# Mapping: habit-tracker (web) to habit-tracker-expo (Expo Router)

Web original: https://github.com/thetanishquejain/habit-tracker at `a14bde8b440164a625af5e3c056e6f6e298fce9b` (MIT, copyright 2026 Tanishque Jain).
Vite 7, React 19, react-router-dom 7, Tailwind 3, recharts, react-hot-toast, canvas-confetti, mock data in `localStorage` behind a 300 ms fake API.

| Web | Port |
|---|---|
| `src/types`, `src/utils/*`, `src/data/*`, `src/services/*`, `src/context/*`, `src/hooks/useHabits.ts`, `useRewards.ts` | copied unchanged except two lines (`react-hot-toast` import and a comment); they are plain TypeScript and React context |
| `localStorage` | `src/storage.ts`: in-memory `localStorage`, loaded from `src/seed.json` at every launch (the demo data the web draws under the capture determinism, dumped by `gate/dump-seed.mjs`) |
| `react-hot-toast`, `canvas-confetti` | `src/lib/toast.ts`, `src/lib/confetti.ts`: no-ops (never part of a compared state) |
| `App.tsx` routes `/`, `/stats`, `/rewards`, `/habit/:id` | `app/index.tsx`, `app/stats.tsx`, `app/rewards.tsx`, `app/habit/[id].tsx`, `app/_layout.tsx` (providers, header, overlay host) |
| `layout/Header.tsx` (NavLink x3, logo link, theme button) | `src/Header.tsx` (Expo Router `Link` over a Pressable with `accessibilityRole="link"`) |
| `ui/Modal.tsx` | `src/overlay.tsx`: an overlay in the same screen, not React Native `Modal` (a separate window the dump shows alone) |
| Tailwind classes | `src/theme.ts` (the Tailwind token values) and inline styles; text sizes as [font size, line height] pairs |
| `HabitCard`, `WeekProgress`, `StreakBadge` | `src/HabitCard.tsx` |
| `ui/*`, `StatCard`, `CheckinButton`, `CoinIcon` | `src/ui.tsx` |

## Stand-ins and gaps (stated, not hidden)

- recharts (completion chart, pie, heatmap) is drawn as an empty image of the same frame: the check can see that a chart is there and where, not what it shows. Unmeasured.
- Not ported (below the first screen or not compared): coupon store, journal, edit and delete dialogs, heatmap, theme toggle behaviour (the button exists, dark mode does not), toasts, confetti.
- The category and frequency selects are read-only fields that step to the next option on tap, not native pickers.
- The logo and the check marks are PNG assets, and the moon icon a rough PNG: the phone's emoji font draws a different check box than Chrome's, and SVG is not read by the check.
- Data is not saved between launches.

## Rules learned (with the round that showed each)

1. A web badge is one `<span>` with its own padding; a View around a Text is two nodes and its text frame lacks the padding, so the three badges of a card stop merging into one run (round 1). Put the padding and background on the `Text`.
2. An inline-flex row of dots and text (`WeekProgress`) or icon and number (`CoinText`) is one element on the web; one `Text` with left padding and the icon drawn over it keeps one frame (round 1, 3).
3. A web `<select>` is read as an empty text box by the web driver (its value is not in the tree). A read-only empty `TextInput` with the value drawn as decorative text (`importantForAccessibility="no"`) gives the same tree, and the Android dump is taken with `--compressed` so decorative views are not listed (round 1).
4. A button whose accessible name differs from its text (`aria-label="Previous month"` over `‹`) is one `Text` with `onPress`, not a Pressable around a Text (round 2).
5. A Ring (`ring-1`) is a box-shadow: `boxShadow`, not a border, or every chip grows 2 dp (round 2). Tailwind `shadow-sm` and `shadow-xl` as `boxShadow` instead of `elevation` (round 4: the dialog's edge pixels changed the colour of a text under it by dE 75).
6. Images (icons, chart frames) need `accessible` to appear in a compressed dump (round 2).
7. A `<textarea>` is an inline box with 6 dp of line-box space under it (round 3).
