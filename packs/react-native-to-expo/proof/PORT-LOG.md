# Port log: react-native-to-expo

Written while porting, not after. Card `harness/contrib/pack/3-port.md`.

## What I read

- The original at its pin: `package.json`, `android/` (root and app `build.gradle`, `settings.gradle`, the manifest,
  `MainActivity.java`), `react-native.config.js`, `metro.config.js`, `index.js`, `src/index.jsx`, `src/createStore.js`,
  `src/i18n.jsx`, the App, Splash, Dashboard, Day, Encounter, Directory, Settings and Export screens, the Layout widget.
- This repository: `harness/contrib/pack.md` and its step cards, `pack-app.md`, `docs/android.md`, `docs/flows.md`,
  `.github/workflows/android-proof.yml`, `examples/minimal-todo-compose` (original build, PREREG, flows, defects),
  `examples/streaks-expo`, `examples/driftnote-compose/seed/seed.mjs` (AsyncStorage seeding).

## Log

1. The original has no lockfile; its dependencies are exact at the top level only. Resolved one lockfile dated the day of the
   pinned commit (`--before=2020-12-22T23:59:59Z`), committed gzipped. `examples/coronika-expo/original/build-original.sh`.
2. `npm ci` failed compiling `sharp` (dev dependency of `@bam.tech/react-native-make`) against the runner's compiler (run
   50235897239). `--ignore-scripts` got past install, then the bundle step failed: the React Native CLI loads that package as a
   plugin and wants its binary (run 50237482104). Deleted the dev-only package after install.
3. Gradle could not resolve `androidx.datastore:datastore-preferences:1.1.7`, pulled by `firebase-messaging:+` of
   `react-native-push-notification` 6.1.3 (run 50236563373). Pinned `firebaseMessagingVersion = "21.0.1"`, the release of the
   commit's month, in the declared patch.
4. JCenter redirected to repo1.maven.org, which answered 429 Too Many Requests for the Android Gradle plugin's dependencies
   (run 50239056437). An init script points JCenter at Maven Central.
5. `stripReleaseDebugSymbols` failed: "No toolchains found in the NDK toolchains folder for ABI with prefix:
   arm-linux-androideabi" with the runner's NDK (run 50239725606). NDK r21e via `ndk.dir`; the build then passed.
6. Original against itself, light and dark (runs 50240544477, 50240549480): every screen byte-identical except About, whose
   Lottie loop differed (98.87 %, 407 px). About is not registered.
7. The flow check on the original (run 50245697612): the name field of the new-person modal is labelled `name *`, so the
   selector `name` failed; a modal window's content root starts at y 0, so `rwa-settle-insets` waited 10 s and recorded
   `settled: false` on every modal checkpoint. Selector fixed and the tag removed from the modal flows before PREREG.md.

## Turned into rules

- pre-port.05: from entry 1
- pre-port.08: from entry 2
- pre-port.07: from entry 3
- pre-port.06: from entry 4
- pre-port.09: from entry 5
- pre-port.12: from entry 6

## Not turned into rules

- Entry 7: selectors are specific to this application's labels.
