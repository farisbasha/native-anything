---
when: phase=plan|scaffold, mode=app
level: should
check: review
evidence: examples/streakly-compose/parity/parity-report.v0.json
---
# Pre-port checklist

- pre-port.01 `rwa doctor --platform android` shows no FAIL lines.
- pre-port.02 The original app builds as a Release APK (`expo prebuild -p android`, `assembleRelease`) and installs on the device.
- pre-port.03 `rwa inventory <app> --init` ran; you read `.rewrite-anything/inventory.md` and chose the port order.
- pre-port.04 The Release APK of both apps is debuggable, so the seed hook can use `run-as` (`fixtures.md`).
- pre-port.05 A seed hook writes the same fixture into both apps, if any screen is dynamic.
- pre-port.06 `flats` hold only surface colours, no text colours.
- pre-port.07 You know who else uses the device: it is shared (booking, night mode, font scale).
- pre-port.08 `rwa capture --build` produced a reference for every route you will port.
- pre-port.09 `RNLayout.kt`, `RNText.kt` (and `RNTextInput.kt` for text fields) are copied into the app; screens use `RNView`/`RNText`.
- pre-port.10 Theme tokens ported with the same names and exact hex values.
- pre-port.11 `Txt` helper with the rounded font size and RN line box (`snippets/RNText.kt`).
- pre-port.12 Every Pressable carries the joined-text label; every text field carries its placeholder label.
- pre-port.13 Fixture seeded on both sides; both Release APKs debuggable so `run-as` works.
- pre-port.14 The one build-time change: a Gradle init script outside the app source sets `debuggable = true` on the Release build type, so `adb shell run-as` can seed the same fixture into both apps (`checklists/fixtures.md`). The JS bundle and Hermes bytecode stay the Release ones.
- pre-port.15 The device is shared: `rwa parity` changes night mode, font scale and status-bar demo mode and `rwa shutdown` puts them back. Touch only the original and the port on it.
