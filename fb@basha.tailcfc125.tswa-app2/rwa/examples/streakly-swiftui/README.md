# Streakly in SwiftUI

A SwiftUI port of [Streakly](https://github.com/TanturliMatteo/streakly), a habit tracker
built with Expo SDK 58, React Native 0.88 and Expo Router (MIT, Copyright (c) 2026 Matteo
Tanturli, see [LICENSE-streakly](LICENSE-streakly)). It was ported screen by screen with the
native-anything skill, and every screen was checked with `nativeany parity`.

![parity board](parity/parity.gif)

Board: [parity/index.html](parity/index.html) (open it locally). Mapping, rules used and
calibrated offsets: [MAPPING.md](MAPPING.md).

## Results

| Screen | Route | First run ink | Final ink | Elements: within 2 pt + text-box rule | Runs | Status |
|---|---|---|---|---|---|---|
| Settings | `/settings` | 89.25% | 98.94% | 9 + 5 of 14 | 5 | PASS |
| New habit | `/new` | 94.79% | 99.83% | 34 + 5 of 39 | 9 | PASS |
| Edit habit | `/edit/h1` | 94.71% | 99.82% | 36 + 5 of 41 | 6 | PASS |
| Today (3 seeded habits) | `/` | 96.43% | 98.93% | 7 + 2 of 9 | 7 | PASS |
| Habit detail (stats, weekly chart, top of calendar) | `/habit/h1` | 99.56% | 99.67% | 33 + 8 of 41 | 5 | PASS |

Runs include re-checks (the last run of every screen is a fresh recapture of both apps). Text-box
rule: RN reports a stretched text box, SwiftUI the glyph box; same origin (or centre / trailing
edge) and height passes. The habit detail screen passed on its first run: it was ported after the shared header and
theme had been fixed on Settings, and its charts are plain shapes.

## What is covered

- Five routes: `/settings`, `/new`, `/edit/h1`, `/`, `/habit/h1`.
- Same fixture in both apps (`seed/seed.mjs`): three habits with up to 52 days of history,
  generated relative to today.
- Light mode, iPhone 16 simulator (iOS 26.4), status bar and home indicator masked.
- Only the first viewport of each screen is compared. Animations, gestures, the reminder time
  wheels and notifications are not part of the check (see MAPPING.md).

## Run it yourself

```sh
git clone https://github.com/TanturliMatteo/streakly && cd streakly
# add "ios": { "bundleIdentifier": "dev.nativeanything.gate.streakly" } to app.json
npm ci && npx expo prebuild -p ios && (cd ios && pod install)

cd /path/to/native-anything/examples/streakly-swiftui
export STREAKLY_DIR=/path/to/streakly NATIVEANY_DEVICE="iPhone 16"
npx native-anything capture --build     # Release build of the RN app (about 10-20 min cold)
npx native-anything parity --all
npx native-anything report
```

After the first build, set `STREAKLY_APP` to the built `Streakly.app` to skip rebuilding.
