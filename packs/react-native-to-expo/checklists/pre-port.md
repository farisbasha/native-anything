---
when: phase=plan|scaffold, mode=app
level: should
check: review
evidence: examples/coronika-expo/original/build-original.sh and the hosted runs named on each line (android-proof.yml)
---
# Before the port

- pre-port.01 The original builds and runs on this machine.
- pre-port.02 Tests of the original pass, or the failing ones are listed.
- pre-port.03 The same seed data is available to both sides.
- pre-port.04 Build the original with a toolchain of its own date, fetched pinned with a SHA-256 check: for React Native 0.6x, Node 16 (Metro 0.5x) and a JDK 11 (Gradle 6, Android Gradle plugin 3.5 to 4.x). The runner's JDK 17 and Node 22 are for the port only. Evidence: coronika built only this way (run 50240544477).
- pre-port.05 Give an original without a lockfile one dated lockfile: `npm install --package-lock-only --before=<day of the pinned commit>`, then `npm ci`. Floating transitive versions of 2026 do not run on a 2020 toolchain.
- pre-port.06 Point every `jcenter()` repository at Maven Central with an init script (`snippets/jcenter-to-central.gradle`). JCenter redirects to repo1.maven.org, which answered the hosted runner with 429 (run 50239056437).
- pre-port.07 Pin each native module's dynamic Gradle version (`+`) to the release current on the commit's day, through the `ext` property the module reads (`firebaseMessagingVersion = "21.0.1"` for `react-native-push-notification` 6). `+` resolved to a 2026 AndroidX artifact the old plugin cannot consume (run 50236563373).
- pre-port.08 Install with `npm ci --ignore-scripts` and delete dev-only React Native CLI plugins whose native binaries no longer compile (`@bam.tech/react-native-make` needs `sharp`): the CLI loads every dependency's `react-native.config.js`, and the bundle step fails on the missing binary (runs 50235897239, 50237482104).
- pre-port.09 Give Android Gradle plugin 3.x an NDK that still has the GNU strip toolchains (r21e, `ndk.dir` in `local.properties`) and unset the runner's `ANDROID_NDK_*` variables; the runner's NDK fails `stripReleaseDebugSymbols` (run 50239725606).
- pre-port.10 Sign the original's Release build with its debug key and make it debuggable in a declared build-time patch: upload keystores and keychain passwords are not public, and the seed needs `run-as`.
- pre-port.11 Add a route hook to the original as a declared build-time patch: a deep link that, after the app's own start-up logic (splash, welcome check), calls the same `navigate` and Redux actions the app's buttons call. Never add screens or state the app does not have (`examples/coronika-expo/original/original.patch`).
- pre-port.12 Capture the original against itself before writing the pre-registration (two captures per state, light and dark) and register only states that come back byte-identical; a looping Lottie animation did not (coronika's About screen, run 50240544477).
