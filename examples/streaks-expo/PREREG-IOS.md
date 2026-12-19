# Streaks on iOS: what the proof covers (written before the run)

Dated 18 Dec 2026, before the first iOS proof that counts (branch or ledger). Changing anything here after a run is a new, dated
amendment below; the old text stays.

## Setup

- Hosted macOS runner, simulator "RWA CI iPhone 16" on the newest iOS runtime of the image (26.5 when written), light, `ios-proof.yml`.
- Original: Flutter 3.50.3, built for the simulator by `original/build-original-ios.sh`. Flutter can only build a simulator app in
  debug mode, so the original is a debug build. Port: Expo SDK 58, Release, `build-ios.sh` (`EXPO_PUBLIC_RWA_PROOF=1`).
- Config: `rewrite-anything.ios.config.json`. Thresholds: the defaults, plus whatever the measured noise floor raises them to. No
  waivers or masks.

## Capture mode (both sides, proof builds only)

Like the frozen clock, these settings make a capture repeatable. They are not part of either app's behaviour:

- **Steady caret.** The New habit sheet autofocuses the name field. On iOS both apps blink the caret with UIKit's keyframes (a
  1 s cycle). The iOS driver wants three identical frames 0.6 s apart, so the sheet settled only by chance. Branch runs 50139215964
  and 50178750885 produced pixel-identical frames of the sheet, yet the second never settled. In capture mode the original sets
  Flutter's `EditableText.debugDeterministicCursor` (`original/ios-capture.patch`, `--dart-define=RWA_PROOF=true`). The port hides
  UIKit's caret and draws Flutter's iOS caret geometry steadily (`app/new.tsx`, `packs/flutter-to-expo/mappings/ios-rules.md`).
  Before relying on it: an A/A of the original with the steady caret, at least 3 captures per screen, must show 0 px² of noise on `new`.
  If the port cannot show a steady caret that matches, both sides hide the caret in capture mode and the caret is listed under
  Not covered.
- **Keyboard introduction off.** The simulator's one-time "slide to type" card is dismissed in the device's preferences before
  its first boot (the workflow step "Keyboard without the slide-to-type introduction").

## Screens

| Screen | Covered on iOS | Why |
|---|---|---|
| today | yes | |
| habit | yes | |
| new | yes, with the system keyboard the original opens | capture mode as above |
| stats | **no** | The original can only be captured as a debug build. On the tallest 7-day bars `MiniBars` overflows its 138 dp box, and a debug build paints an overflow indicator there that a release build does not. Android, a release build, covers stats. |

## Planted defects

`defects.json`, fixed 17 Dec before any defect run. d6 and d7 are on stats, so on iOS they are reported as **not run** and
counted neither as caught nor as missed. The other 9 run on today, habit and new.

## Amendment 1 (18 Dec 2026, after branch run 50185738372, before any run that counts)

- The A/A of the original with the steady caret (3 captures per screen) gave 0 px² on today and habit. On `new` the only difference
  between captures was the keyboard's QuickType suggestion bar ("I / The / I'm" in one capture, empty in two); the caret did not
  differ. Capture mode now also turns keyboard predictions off for the device (workflow step "Keyboard without the slide-to-type
  introduction and without suggestions"). The same device runs both apps.
- That run's port scored today 73.7 %, habit 55.3 % and new 40.9 %. The causes were structural, not thresholds: the iOS navigation
  bar lacked its bottom inset, the sheet ignored `useSafeArea` and the keyboard inset, the iOS back icon was wrong, and the SF
  tracking rule was missing. These are fixed as rules in `packs/flutter-to-expo/mappings/ios-rules.md`, not from the capture.

## Amendment 2 (19 Dec 2026, after the branch defect run 50404926396, before the run that scores d12)

- d8 (Best streak shows the current streak) changes no pixel on this seed: habit `h1` has a current and a best streak of 3, so the
  defect build draws the same "3". It was missed (habit passed at 99.46 %). d8 stays in `defects.json` as registered and keeps its
  result; it says nothing about the judge.
- A visible variant of the same wrong-number bug is registered as a new row, before any run of it: **d12-best-streak-off-by-one**,
  the Best streak tile shows one day less than the longest run ("2" instead of "3"), same screen and region as d8. It runs on iOS and
  on Android (the same `defects.json`).
