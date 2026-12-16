---
when: phase=plan|scaffold, mode=app
level: should
check: review
evidence: examples/streakly-swiftui/parity/parity-report.v0.json
---
# Pre-port checklist

- pre-port.01 `rwa doctor` shows no FAIL lines.
- pre-port.02 The original app builds for the iOS simulator in Release (`expo prebuild`, `pod install`).
- pre-port.03 `rwa inventory <app> --init` ran; you read `.rewrite-anything/inventory.md` and chose the port order.
- pre-port.04 A seed hook writes the same fixture into both apps (`fixtures.md`), if any screen is dynamic.
- pre-port.05 `flats` hold only surface colours, no text colours.
- pre-port.06 `rwa capture --build` produced a reference for every route you will port.
- pre-port.07 Theme tokens ported with the same names and exact hex values.
- pre-port.08 Every `Txt` variant maps to size + weight + tabular + kerning.
- pre-port.09 Fixture seeded on both sides; dates come from the same clock.
- pre-port.10 Accessibility labels mirror RN (`accessibilityLabel` props, and Pressable label joins).
- pre-port.11 The one change to the RN app: `ios.bundleIdentifier` in `app.json` when `expo prebuild` needs one. Say so in `MAPPING.md`.
