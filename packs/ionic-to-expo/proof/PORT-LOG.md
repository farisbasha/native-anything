# Port log: ionic-to-expo

Written while porting, not after. Card `harness/contrib/pack/3-port.md`.

## What I read

- The original at its pin: `package.json`, `angular.json`, `capacitor.config.ts`, `android/` (manifest, `app/build.gradle`,
  `variables.gradle`, styles), `.github/workflows/CI.yml` and `capacitor-sync.yml`, `src/index.html`, `src/main.ts`, the
  environments, `app.routes.ts`, `app.component.*`, the tabs routes, every page template, the guards and `UserService`.
- `@capacitor/preferences` 8.0.1 (`PreferencesConfiguration.java`, `Preferences.java`) for where it stores data.
- This repository: `harness/contrib/pack-app.md`, `docs/flows.md` (A/A), `.github/workflows/android-proof.yml`,
  `scripts/android-proof-meta.mjs`, `examples/coronika-expo` and `packs/react-native-to-expo/proof/` (the model proof).

## Log

1. The production web configuration turned on Angular's service worker; in the WebView it showed an "Update available!"
   toast on some launches (run 50367091401). Switched to the original's own native-build commands (`npm run build`,
   `npx cap sync`), checked identical apart from the toast on the screens compared (pre-port.04).
2. The hook's `ion-button[aria-label="Filter"]` matched nothing: Ionic moves `aria-label` to the inner button (run 50367091401;
   the filter modal and popover did not open). Found by icon (pre-port.06).
3. The hook navigated while the start-up page was entering; login, signup and support came out 2 to 52 px lower in 1 or 2 of
   5 captures (run 50374600854). The hook now waits for the start-up page (pre-port.05).
4. The About popover opened at two places 92 px (35 CSS px) apart depending on when the hook pressed (runs 50382248289,
   50393296410): the page was still in its 40 px enter slide (`md.transition.js`). A tap in a flow after
   `waitForAnimationToEnd` placed it the same way every time. Registered as a flow checkpoint only (pre-port.07).
5. `hideKeyboard` pressed Back with the hardware keyboard and left the login page (run 50382248289) (pre-port.09).

## Turned into rules

- pre-port.04: from entry 1
- pre-port.05: from entry 3
- pre-port.06: from entry 2
- pre-port.07: from entry 4
- pre-port.09: from entry 5

## Not turned into rules

- None yet: the port has not started.
