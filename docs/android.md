# Android app mode (alpha)

`rwa prove` also works on a real Android device over adb. The same loop as iOS: install both apps,
open one screen in each, capture, diff pixels (ink match), compare element frames. Set
`"platform": "android"` in the config.

Status: the driver ran on one device (Samsung Galaxy A22 5G, Android 13, One UI): install, seed, capture, frames,
noise floor, report and restore all ran through the CLI. Emulators are not tested yet. Pack:
[`packs/expo-to-compose`](../packs/expo-to-compose) (experimental). Sample result: [examples/streakly-compose](../examples/streakly-compose)
(5 of 5 screens pass, ink 98.6 to 99.9%).

## Requirements

- Node 20+, `adb` (set `ADB` or `ANDROID_HOME`, or put platform-tools on PATH), one device with USB
  debugging on. If several are online, set `"device"` to a serial. `rwa doctor --platform android` checks this.
- The two apps as APKs. The builds need a JDK 17 and the Android SDK; they can run on another machine
  (`native.build` and `original.build` are shell commands, so a script may build over ssh and copy the APK back).

## Config

```json
{
  "platform": "android",
  "device": "${ANDROID_SERIAL}",
  "original": { "bundleId": "com.example.app", "scheme": "exampleapp", "app": "${ORIGINAL_APK}" },
  "native": {
    "bundleId": "com.example.app.compose",
    "app": "app/build/outputs/apk/release/app-release.apk",
    "build": "./build.sh",
    "routeMode": "launch-arg"
  },
  "seed": "node seed/seed.mjs",
  "screens": [{ "name": "today", "route": "/" }]
}
```

`bundleId` is the Android package. `scale`, `statusBarPt` and `homeIndicatorPt` default to values read
from the device (px per dp from `wm density`, bar heights from `dumpsys window`); all lengths in the
report are dp. `native.routeMode: "launch-arg"` starts the native app with
`am start -n <package>/<launcher> --es RwaRoute <route>`; `"deeplink"` uses
`am start -a VIEW -d <scheme>://<route> <package>`. The original app always opens through its deep link.
`seed` runs once per session with `RWA_SERIAL`, `RWA_ORIGINAL_PKG` and `RWA_NATIVE_PKG`;
app data is reachable through `adb shell run-as` only if the APKs are debuggable. On slow devices and emulators set `launchWaitMs` (default 800) so lists that load after the first paint are on screen before the first capture; the hosted emulator workflow uses 6000. An emulator's status bar can be taller than the insets report (Pixel 6: 48 dp), so set `statusBarPt` for it. When the port is React Native too (bare React Native to Expo), set `"textBoxRule": false`: the text-box rule lets a text element whose width differs pass the frame check, because React Native reports a stretched text box and SwiftUI, Compose or Flutter the glyph box. With React Native on both sides both report the same box, so the rule would only hide real width differences. Turning it off can only make a proof stricter.

## What the driver does

| Step | Command |
|---|---|
| install | `adb install -r -t -d <apk>` |
| cold start a screen | `am force-stop` both apps, then `am start -S -W` |
| capture | `adb exec-out screencap -p` until three identical frames; black and one-colour (splash) frames never count; a lock screen (keyguard reported by `dumpsys window`) stops the run. With a focused EditText (from `uiautomator dump`), the capture retakes up to 6 frames, 150 ms apart, until the field has shown both cursor phases, then keeps the frame with the visible cursor. It does this on both sides, so the cursor is compared too. A field that never changes keeps its frame as it is, so a cursor on one side only is a finding. Nothing is masked |
| old target SDK | once after the original is installed: when its `targetSdk` is below the device's minimum supported one (28 on Android 14), the driver opens it, taps OK on Android's "built for an older version" warning and closes it, so no capture shows the warning. Android remembers the answer until the app is uninstalled. The app is not changed |
| system dialog guard | a capture whose front window is a system dialog (package `android` or the permission controller) fails with the dialog's text instead of being judged as the screen |
| element frames | `adb exec-out uiautomator dump`, labels = content description else text, converted to dp |
| device state | night mode (`cmd uimode night`), font scale 1.0, status-bar demo mode; saved to `.rewrite-anything/device-state.json` and put back by `rwa shutdown` |

## Frames

Elements are labelled nodes (content description, else text) in dp. An RN Pressable is one element whose label
joins its child texts with ", "; give the Compose clickable the same `contentDescription`. A page kept mounted
under a transparent-modal page is dropped when an earlier (front-most) full-screen sibling covers it
(heuristic, seen on react-native-screens only). The system bars are not in the One UI dump: their heights come
from `dumpsys window`.

## Emulator and CI

The same driver runs on an Android emulator. `.github/workflows/android-proof.yml` boots an API 34 x86_64 emulator on a hosted runner, builds
the apps for x86_64, runs `rwa prove` and uploads the board and report ([docs/ci.md](ci.md#reproducing-an-android-proof-on-a-hosted-emulator)).
An original that targets an SDK below 26 is letterboxed by Android at a 1.86 aspect ratio on a taller screen such as the Pixel 6; dispatch
with `emu_profile=pixel_2` (1080 x 1920) so it fills the screen as it did on the phones it was written for. Behaviour: `flows` (Maestro files, space separated) runs `rwa flows run` after the proof, on the original and the port, and judges every checkpoint like a screen ([docs/flows.md](flows.md)). Set `ANDROID_SERIAL=emulator-5554` (or `"device": "emulator-5554"`) to run it on a local emulator. Emulator numbers and physical-device numbers are kept
apart. Flutter apps: [docs/flutter.md](flutter.md).

## Porting tip: layout and text helpers

A Compose port built from `Column`, `Row`, `padding` and `Text` stays at 85 to 97% ink on a phone whose density gives
half pixels (2.8125 px per dp): Compose rounds every size on its own, Yoga keeps floats and snaps once, and RN draws text
through `StaticLayout` with two paint flags Compose does not set. The pack ships the helpers that remove the
gap (`RNView`, `RNText`, `RNTextInput`); see the pack's `mappings/layout-rules.md` for the Yoga and React Native
sources and the before/after numbers. The driver does not depend on them.

## Known limits

- The status-bar demo mode (`sysui_demo_allowed`, the `com.android.systemui.demo` broadcasts) is best effort:
  One UI ignored it on the A22 (real clock and battery stay). The status bar and the navigation bar are masked
  in the diff, so the score does not depend on it.
- uiautomator needs an idle UI: a looping animation makes the dump fail.
- Only the first viewport of each screen is compared, light mode, one font scale.
- The device is shared with whatever else you run on it: `rwa prove` changes night mode and font scale
  while it runs. `rwa shutdown` restores them. If a run crashes, run `rwa shutdown` before anything else.
