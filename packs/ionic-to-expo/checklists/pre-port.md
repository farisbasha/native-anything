---
when: phase=plan|scaffold, mode=app
level: should
check: review
evidence: examples/ionic-conference-expo/original/build-original.sh and the hosted runs named on each line (android-proof.yml)
---
# Before the port

- pre-port.01 The original builds and runs on this machine.
- pre-port.02 Tests of the original pass, or the failing ones are listed.
- pre-port.03 The same seed data is available to both sides.
- pre-port.04 Build the original's web assets with the command its own native build uses (`npm run build`, then `npx cap sync`, as its `capacitor-sync.yml` does), not the production configuration of its web CI: that one turns on Angular's service worker, whose update toast appears on some launches in the WebView and not others (run 50367091401).
- pre-port.05 Add a route hook as a declared build-time patch: an intent filter for a private scheme and a few lines that, once the start-up navigation has ended and its page has entered, call the router as the app's own links do. Navigating while the start-up page is still sliding in cuts its transition short and leaves the new page part-way down (runs 50374600854: 2 to 52 px in 1 of 5 captures).
- pre-port.06 Find Ionic buttons by their icon or text, not by `aria-label`: Ionic moves `aria-label` from `ion-button` to its inner native button, so `ion-button[aria-label=...]` matches nothing after hydration (run 50367091401: neither the filter modal nor the popover opened).
- pre-port.07 Register an overlay that is placed from its button's position (a popover) as a flow checkpoint reached by a tap after `waitForAnimationToEnd`, not as a screen opened by a scripted press: Ionic's `ion-page-invisible` is gone when the 40 px enter slide starts, so a press right after it can hit a button still moving, and the About popover landed at two places 92 px apart (run 50393296410); the tap in the flow never did (runs 50382248289 to 50393296410).
- pre-port.08 Seed Capacitor Preferences through its SharedPreferences file `shared_prefs/CapacitorStorage.xml` (`@capacitor/preferences` 8, group `CapacitorStorage`), written with `run-as` into a debuggable Release (`examples/ionic-conference-expo/seed/seed.mjs`).
- pre-port.09 With the emulator's hardware keyboard, do not use Maestro's `hideKeyboard` in a flow: with no soft keyboard up it presses Back and leaves the page (run 50382248289, `logout-login`).
