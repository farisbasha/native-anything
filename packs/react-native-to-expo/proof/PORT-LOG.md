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

8. Port build: Gradle 8 failed evaluating `@iconscout/react-native-unicons/android/build.gradle` ("Could not find method
   jcenter()"): a JavaScript-only package that ships an empty Android project, autolinked by Expo (run 50256100046). Excluded it in
   `react-native.config.js` (`platforms: { android: null }`).
9. Port bundle: `react-native-svg-transformer` 1.5.3 could not load a Babel transformer: `@expo/metro-config` was installed nested
   under `expo/node_modules`, and `expo`'s `exports` field blocks that path, so it fell back to the removed
   `metro-react-native-babel-transformer` (run 50256856741). Added `@expo/metro-config` (the version `expo` pins) as a dev dependency.
10. Port bundle: the original's `babel.config.js`, rewritten to `babel-preset-expo`, could not find the preset, nested the same way
    (run of commit "hoist @expo/metro-config"). Deleted the Babel config: Expo applies its preset when there is none, and it already
    has the two proposal plugins the original added.
11. Launch check (port against itself, run 50258612962): the build ran, but every deep link left the launcher in front ("Did the app
    crash on start?"); a launch without a link (`--es RwaRoute`) ran `main` without an error. Probe run 50265396113: no exception
    in the log, a splash frame, then the launcher. Hypothesis: the app exits itself. Splash.jsx calls `BackHandler.exitApp()` when the
    tab state's `history` has one entry; the original's `backBehaviour` prop is misspelt, so the default applies, and that default
    changed from `'history'` (React Navigation 5 `TabRouter`) to `'firstRoute'` (7 `SwitchRouter`), which keeps only the focused
    first route. Set `backBehavior="history"` on both tab navigators.
12. Launch check again with `backBehavior="history"` (run 50269815980): every registered route opens and stays in front on the
    port (13 of 13, port against itself 100 %). The hypothesis of entry 11 holds. Looking at the port only: two header bars
    ("App", then the tab's name) above every screen; React Navigation 6 turned bottom-tab headers on by default. Set
    `headerShown: false` on both tab navigators.
13. Window height (before any comparison): the modals size themselves in `vh()` of `Dimensions.get('window').height`. React Native
    0.63 took it from the app's resource metrics (`DisplayMetricsHolder.java`), 0.88 from the window bounds, which edge-to-edge
    include the navigation bar (`DeviceInfoModule.kt`). The port subtracts the bottom inset where the app stores the height.
    Unverified until the modal checkpoints of the registered run.
14. **First complete registered run** (port commit `5584c4b`, runs 50273766965 light and 50273772028 dark; noise floor of the
    original 3 captures: 100 %, 0 px, 0 dp on all 13 screens in both). Kept as it is, before any fix:
    - Light: PASS 1 (export 99.28 %), CLOSE 7 (encounter 98.64, ventilation 98.60, tips 98.30, overview 98.20,
      tip-not-feeling-well 98.20, day 97.31, menu 96.66), FAIL 5 (directory 94.88, settings 93.51, dashboard 92.78,
      day-empty 80.23, legal 71.57). Flows: 0 of 13 checkpoints; `add-encounter` and `new-person` stop at their first step after
      a modal opens (the port leaves the screen: the launcher is in front).
    - Dark: PASS 1 (export 99.14 %), CLOSE 5 (encounter 98.36, ventilation 98.18, tips 97.61, day-empty 96.89,
      tip-not-feeling-well 96.79), FAIL 7 (day 96.45, menu 93.31, directory 90.41, dashboard 89.42, settings 89.26,
      legal 66.39, overview 56.76 with a 46440 px² cluster). Flows: 0 of 13.
    - Measured, before any change: every text element of the port is 1.2 to 2.3 dp wider than the original's (`daily overview`
      170.7 -> 173.0 dp, `encounters` 64.8 -> 66.3, `privacy` 61.3 -> 62.5), heights and left edges equal; long paragraphs
      drift 1.9 to 3 dp to the right along a line (legal). React Native 0.88 draws text with `isLinearText = true`
      (`CustomStyleSpan.kt`), 0.63 only sets subpixel text (`CustomStyleSpan.java`): unhinted advances are wider.
15. Overview, both appearances (run 50273766965: flat surface in the wrong colour, 44688 px²; dark 46440 px²): beside the
    centred "export overview" row the port shows the Layout's background (#f7f7f7 sampled on the port) where the original is white.
    In the source the white comes from Layout's helper view (`position: absolute`, bottom 50 %, `zIndex: -1`, colour BACKGROUND).
    Hypothesis: React Native 0.88 draws a child with a negative `zIndex` under its parent's background. Change: drop `zIndex: -1`
    from the two helper views (each is already its parent's first child, so it stays under its siblings).
16. Flows: on the port the app leaves the screen whenever a modal opens (runs 50273766965, 50273772028). A diagnostic branch
    (`rn-expo/diag-modal`, never merged) opened the directory's "more" modal from a route: probe runs (50288935330, 50285521763, 50281475560; the last has the error boundary) showed only a React
    layout-effect stack in the log; with an error boundary that logs the error the message was
    `TypeError: Cannot read property 'createInteractionHandle' of undefined`. React Native 0.88 removed `InteractionManager`
    (`index.js`: undefined in release builds), and react-native-modal calls it in every release (13.0.2 and 14.0.0-rc.1).
    Change: vendor react-native-modal 13.0.2 (MIT) with a no-op `InteractionManager` stub, resolved by Metro under its own name,
    so the app's imports stay; `react-native-animatable` 1.4.0 (its dependency) becomes a direct one.
17. Run 2 (port with entries 15 and 16; runs 50291776033 light, 50291788772 dark). Screens: light the same numbers as run 1
    (PASS 1, CLOSE 7, FAIL 5); dark PASS 1, CLOSE 6, FAIL 6: overview 56.76 % -> 97.67 %, the 46440 px² cluster is gone (entry 15
    holds). Flows: every step now runs on the port (entry 16 holds), 0 of 13 checkpoints pass. Measured on the modal checkpoints
    (light `02-new-person`, `02-select-location`): a 1078 x 61 px cluster at y 2338 px, the navigation-bar strip, where the port's
    modal sheet reaches the bottom of the screen and the original's ends above the black bar; after typing (`03-name-typed`) the
    port's sheet sits about 23 dp higher, the original's does not move. Hypothesis: the RN 0.88 modal is edge-to-edge like the
    app (system-bars.02), so the sheet runs under the bar, and the IME's bar (shown with the emulator's hardware keyboard) reports a
    keyboard inset that the modal's `KeyboardAvoidingView` pads by. Change: in the vendored modal, a bottom margin of the bar's
    inset and a black bar drawn under it; with the sheet ending above the bar, the keyboard inset no longer overlaps it.
    Everything else that fails is text drawn 1.2 to 2.3 dp wider (entry 14); no change made for it.
18. Run 3 (runs 50299041965 light, 50299054708 dark): screens as in run 2; flows 0 of 13. `02-new-person` 19.12 % -> 94.57 %
    (only text left): the navigation-bar strip of entry 17 holds. Measured on what is left of the flows:
    - `02-select-location`: the sheet's title at y 256.8 dp on the original, 230.1 on the port, 26.7 dp higher. The sheet is
      `vh(55)`; 26.7 / 0.55 = 48.5 dp, the status bar (48.76 dp). So 0.63's window height also left out the status bar; entry 13
      subtracted only the navigation bar. Change: subtract both insets (system-bars.03).
    - `03-name-typed`: after typing, the port's sheet rises 24.0 dp (`new person` 455.2 -> 431.2), the original's stays. 0.63's
      `ReactRootView` reports a keyboard only above 60 dp (`mMinKeyboardHeightDetected`); with the emulator's hardware keyboard the
      IME shows only a bar, which 0.88 reports. Not changed: a known difference (system-bars.05), not something a port emulates.
19. Subset run 50307171418 (light, `export` and the `add-encounter` flow): with both insets subtracted the location sheet's title
    is at y 256.8 dp on both sides (`Climbing gym` 604.2 on both). Entry 18's correction holds.
20. Run 4, the final port (commit `410e35b`; runs 50310693731 light with planted defects, 50310708345 dark). Screens: light PASS 1,
    CLOSE 7, FAIL 5; dark PASS 1, CLOSE 6, FAIL 6 (numbers in proof/README.md). Flows: every step runs on the port in both
    appearances; 0 of 26 checkpoints pass; the location sheet now differs only in text (96.13 % light, 97.01 % dark). The planted
    defects of this run are **void**: all 16 rebuilt APKs crashed at start (`DefaultNewArchitectureEntryPoint.load`, native
    libraries not found: `build.sh` defaulted to arm64-v8a because the defects step does not set `FLUTTER_TARGET_PLATFORM`), and
    the scorer counted the launcher screenshot as "caught" for all 16. Change: `build.sh` defaults to x86_64 on a hosted runner;
    the defects are run again.
21. Defects again (run 50325659684): every planted build gave the faithful port's numbers (export 99.28 % with d13, dashboard
    92.78 % with d01 and d02 ...), 3 of 16 "caught" only by clusters the faithful port has too. The build logs show no bundling:
    React Native's bundle task tracks only .js/.jsx/.ts/.tsx files, and the switch was `src/rwaDefect.json`, so Gradle kept the
    faithful bundle. These results are void as well. Change: the switch is `src/rwaDefectId.js`. (`ios-defects.sh` checks the
    bundle hash for exactly this; `android-defects.sh` does not.)
22. Defects, third run (50333197996, the .js switch): every defect build differs from the faithful one (inks move: d06 59.77 %,
    d15 82.92 %, d13 98.80 % with the colour finding on `export now`). 14 of 16 caught; d07 (no-op, amendment 1) and d12 (outside
    its region) scored *other finding only*, recorded as missed with the reason.
23. Security updates of the port's runtime dependencies (Dependabot on `examples/coronika-expo`; the pinned original is unchanged):
    moment 2.29.1 -> 2.29.4 (GHSA-wc69-rhjr-hc9g ReDoS, GHSA-8hfj-j24r-96c4 locale path traversal; patch release, same formats),
    lodash 4.17.20 -> 4.18.1 (GHSA-r5fr-rjxr-66jc, GHSA-xxjr-mmjv-4gpg, GHSA-29mw-wpgm-hmr9; the app uses `cloneDeep` only),
    uuid 8.3.2 -> 11.1.1 (GHSA-w5hq-g745-h8pq, bounds check when `buf` is passed; a major, taken because the app calls only
    `v4()` with no arguments, whose output is the same, and `crypto.getRandomValues` comes from `src/polyfills.js` as before),
    overrides css-what ^8.1.0 and minimatch ^11.0.8 (build-time packages, as `examples/streaks-expo` does). Proved by the ledger run.

## Turned into rules

- pre-port.05: from entry 1
- pre-port.08: from entry 2
- pre-port.07: from entry 3
- pre-port.06: from entry 4
- pre-port.09: from entry 5
- pre-port.12: from entry 6
- nav.04: from entries 11 and 12
- nav.07: from entry 12
- system-bars.03: from entry 13
- text.01: from entries 14 and 17 (a known difference, not a fix; main decided against emulating the old engine)
- modules.12: from entry 16
- system-bars.02: from entry 17 (modals)
- system-bars.03: corrected by entry 18
- system-bars.05: from entry 18 (known difference)

## Not turned into rules

- Entry 7: selectors are specific to this application's labels.
- Entries 8 to 10 (autolinking of a JS-only package, nested `@expo/metro-config` and `babel-preset-expo`): turned into rules once a
  second application shows them; for now they are in `examples/coronika-expo/MAPPING.md`.
