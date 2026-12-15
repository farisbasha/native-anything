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

Samsung Galaxy A22 5G, Android 13, light mode, first viewport, ten runs per screen. No screen passes.

| Screen | Route | First run ink | Final ink | Elements within 2 dp (or text-box rule) | Status |
|---|---|---|---|---|---|
| Settings | `/settings` | 70.02% | 90.08% | 21 of 21 | FAIL |
| New habit | `/new` | 82.40% | 85.81% | 66 of 66 | FAIL |
| Edit habit | `/edit/h1` | 82.47% | 84.96% | 66 of 66 | FAIL |
| Today (3 seeded habits) | `/` | 82.80% | 97.57% | 42 of 43 | CLOSE |
| Habit detail | `/habit/h1` | 94.11% | 96.40% | 35 of 39 | FAIL |

Pass needs ink 98.5%. Element frames are almost all matched; the remaining gap is 1 to 3 px of vertical drift
from pixel snapping (RN snaps absolute edges, Compose rounds every size; see the pack's `layout-rules.md`).
The original compared with itself scores 100% on every screen (three captures each), so the gap is the port.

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
