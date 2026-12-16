# Step-0 gate notes (where the defaults come from)

Before building the CLI we checked that the whole pipeline works on an ordinary Mac
(8 GB M-series, Xcode 26.4, iOS 26.4 simulator, Maestro 2.13) with a current Expo app:
[Streakly](https://github.com/TanturliMatteo/streakly) (Expo SDK 58, RN 0.88, expo-router,
Reanimated 4, MIT).

## What worked

- Release simulator build from source (bundle embedded, no Metro).
- Deep links to all 5 routes with `simctl openurl` after one accepted "Open in …?" prompt.
- Screenshots with `simctl io screenshot`, element frames with `maestro hierarchy`.
- A hand-written SwiftUI port of one screen matched the original in 5 iterations of about 50 s.

## Problems found, and what the CLI does about them

| Problem | Handling in `rwa` |
|---|---|
| Expo's module scanner has a hard-coded 5 s timeout; a cold build on a slow disk fails at the end | the original build is retried once when that message appears (the retry is incremental, about 100 s) |
| iOS asks "Open in …?" for a custom scheme the first time | the answer is written into the simulator's `com.apple.launchservices.schemeapproval.plist` before boot (verified: no prompt); if the device is already booted, it is accepted once through a Maestro flow (also verified). iOS remembers it per scheme and simulator |
| The cold-launch frame is black and the splash is one colour, both "stable" | captures need 3 identical frames that are not near-uniform and not 98.5 % one colour |
| Launching app B from app A shows a "◀ A" breadcrumb | both apps are terminated before every capture, and the status bar is masked |
| Maestro screenshots are 1 px narrower than simctl's | all proof captures use simctl; Maestro only drives and reads the hierarchy |
| Debug (dev-client) builds need Metro | the original is built in Release |
| Dynamic routes need data | a seed hook writes the same fixture into both apps |
| `maestro hierarchy` takes about 30 s | element frames are read only when pixels already pass (or with `--frames`) |

## Why "95 % match" means nothing

A naive first port scored 99.3 % raw because the white background matches. The ink score
(mismatches over pixels that are not a flat surface colour) moved from 91.7 % to 98.9 % over
the same iterations. The defaults (ink >= 98.5 %, no solid diff cluster over 150 px², all
labelled elements within 2 pt) sit between the rules-only port (97.3 %) and the calibrated one
(98.9 %). See `packs/expo-to-swiftui/checklists/thresholds.md`.

## Typical timings

| Step | Time |
|---|---|
| `npm ci` (sample) | 1 m 45 s |
| `pod install` (first time) | 5 m 47 s |
| xcodebuild Release, cold | 7 m 26 s, plus a 1 m 43 s retry |
| first simulator boot (headless) | 2 m 38 s |
| one SwiftUI proof iteration | 15-25 s, plus about 30 s when frames are read |
