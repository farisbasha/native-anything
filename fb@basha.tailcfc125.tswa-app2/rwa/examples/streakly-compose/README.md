# Streakly in Jetpack Compose

A Jetpack Compose port of [Streakly](https://github.com/TanturliMatteo/streakly), a habit tracker built
with Expo SDK 58, React Native 0.88 and Expo Router (MIT, Copyright (c) 2026 Matteo Tanturli, see
[LICENSE-streakly](LICENSE-streakly)). It was ported screen by screen with the
[`expo-to-compose`](../../packs/expo-to-compose) pack and checked with `rwa parity` on a physical Android device.
The same app has a SwiftUI port: [`examples/streakly-swiftui`](../streakly-swiftui). Both side by side:
[`examples/streakly-both-natives`](../streakly-both-natives/index.html).

![parity board](parity/parity.gif)

Board: [parity/index.html](parity/index.html). Mapping, rules used, calibrated values and what is not ported:
[MAPPING.md](MAPPING.md). Report (schema v0): [parity/parity-report.v0.json](parity/parity-report.v0.json).

## Results (honest)

Samsung Galaxy A22 5G, Android 13, light mode, first viewport. Six runs per screen: the first run is the port with the
Yoga-style layout helper but the old `BasicText`, the sixth is the final code (text through React Native's `StaticLayout`
path). **All five screens pass.**

| Screen | Route | First run ink | Final ink | Largest cluster | Elements within 2 dp | Status |
|---|---|---|---|---|---|---|
| Settings | `/settings` | 91.09% | 99.49% | 3 px² | 21 of 21 | PASS |
| New habit | `/new` | 97.35% | 98.64% | 0 px² | 66 of 66 | PASS |
| Edit habit | `/edit/h1` | 96.89% | 98.87% | 1 px² | 66 of 66 | PASS |
| Today (3 seeded habits) | `/` | 95.64% | 99.95% | 0 px² | 43 of 43 | PASS |
| Habit detail | `/habit/h1` | 97.75% | 99.80% | 0 px² | 39 of 39 | PASS |

Before this helper set (ten runs, root density 0.9999 and +0.4 dp nudges): Settings 90.08%, New 85.81%, Edit 84.96%,
Today 97.57%, Habit 96.40%, none passing. The nudges are gone; the one constant that is not derived is the switch thumb
colour (measured, see [MAPPING.md](MAPPING.md)). What made the difference: [`RNView`](../../packs/expo-to-compose/snippets/RNLayout.kt)
keeps Yoga's float sizes and snaps once per node like Yoga; [`RNText`](../../packs/expo-to-compose/snippets/RNText.kt)
lays text out with `StaticLayout` and the paint flags React Native uses; [`RNTextInput`](../../packs/expo-to-compose/snippets/RNTextInput.kt)
hosts a platform `EditText`. Evidence per step: the pack's [layout-rules.md](../../packs/expo-to-compose/mappings/layout-rules.md).

The pass line is ink 98.5%, no solid cluster over 150 px², every labelled element within 2 dp. The original compared with
itself scores 100% on every screen (three captures each), so the remaining difference is the port. One device, one
density (2.8125 px per dp), first viewport, no animation, scroll or dark mode: not proof for other phones.

## Run it yourself

```sh
git clone https://github.com/TanturliMatteo/streakly && cd streakly
npm ci && npx expo prebuild -p android --no-install
# Gradle init script from the pack (snippets/debuggable-release.gradle) in $GRADLE_USER_HOME/init.d/,
# then: cd android && ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a   (about an hour cold)

cd /path/to/rewrite-anything/examples/streakly-compose
export STREAKLY_APK=/path/to/app-release.apk ANDROID_SERIAL=<adb serial> ANDROID_BUILD_HOST=user@linux-box
npx rewrite-anything doctor --platform android
npx rewrite-anything parity --all          # builds the Compose APK with ./build.sh, installs both, captures, diffs
npx rewrite-anything report
npx rewrite-anything shutdown              # restores night mode, font scale, demo mode on the device
```

Both Release APKs are `debuggable` so the seed hook can write app data with `adb shell run-as`; the JS bundle
and Hermes bytecode are the Release ones. Builds are heavy: the Mac used for this run only talked to the device;
Gradle ran on a Linux box.
