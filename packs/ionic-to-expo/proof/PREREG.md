# Pre-registration: ionic-to-expo

Written 19 December 2026, before any port file exists. The original was built and captured on the hosted emulator, against
itself, to choose the screens, to check that each one is reached and stable, and to check the flows (runs listed below). The
port is not written yet: no port file exists in this repository or anywhere else, and none was built or captured.

Why: the first proof of the `ionic-to-expo` pack. A hybrid application (Angular pages and Ionic web components drawn in the
Android System WebView, native features through Capacitor plugins) moved to a native one (React Native views through Expo,
no WebView), keeping every screen, state and behaviour.

## Application

- Repository: https://github.com/ionic-team/ionic-conference-app
- Commit: `d79ae17f7b3f5c272b3d446e04066cc88a774fc2` (15 December 2026, "test: stop two unit tests waiting on Ionic to render in jsdom (#1947)")
- Licence: MIT, `LICENSE` at that commit (read; "Copyright 2015-present Drifty Co."). Copied as
  `examples/ionic-conference-expo/LICENSE-original`.
- What it is and who uses it: the Ionic team's official sample application for Ionic Angular (a conference schedule with
  speakers, favourites, a login and a side menu); maintained with the framework (3,587 stars and 1,788 forks on 19 December 2026, GitHub API).
- Size: 13 pages under `src/app/pages/` (tutorial, schedule, schedule filter modal, session detail, speaker list, speaker
  detail, about and its popover, map, login, signup, support, account), the side menu in `app.component.html`, three route
  guards, three services; data from the bundled `src/assets/data/data.json` (1 day, 20 sessions, 13 speakers, 10 tracks).
  Ionic Angular 9.1.0 (`@ionic/core` 9.1.0, material design mode on Android), Angular 22.3, ionicons 8.1.1, Capacitor 8.7.1
  (`@capacitor/app`, `haptics`, `keyboard`, `preferences`, `splash-screen`, `status-bar`), leaflet 1.9 for the map. Its own
  Android project (`android/`, Gradle 8.14, Android Gradle plugin 8.13, compile and target SDK 36, min SDK 24) is committed.
  Light and dark: it follows the system (`prefers-color-scheme`) unless an appearance is picked in the menu.
- Candidates: this pair's entry in `packs/wanted.yaml` names this sample, scouted on 18 December (#558). GitHub searches on
  19 December (`ionic angular capacitor app` and the topics `ionic` + `angular`, by stars) found libraries and starters (Ionic
  Framework itself, form libraries, generators, `ionic-svelte`) and applications with 0 to 5 stars, a single screen or no
  licence (`ashenwgt/ionic-capacitor-ssl-pinning`: no licence; `NDZL/ionic-ang-cap-PersistOnReload`: MIT, one screen). The
  conference app is the only permissively licensed, maintained Ionic Angular application with enough screens: no account or
  server, bundled data, an Android project in the repository. No other Ionic application was built. Not in this repository before: no earlier proof, example or pack uses it.

## Build-time edits to the original (`examples/ionic-conference-expo/original/`)

None changes what a screen shows or does once it is open. Each is listed again in the port's mapping notes.

1. **Route hook** (`original.patch`: `src/app/rwa-route.ts`, two lines in `app.component.ts`, and a `VIEW` intent filter for
   `ionicconf://` in the manifest). On a cold start from an `ionicconf://<screen>` link, once the start-up navigation has ended
   and its page has entered, it opens that screen with the router (`navigateByUrl`, the call the app's own links make). For the
   three states that are not routes it then presses the same button a user presses: the filter button of the schedule toolbar
   (filter modal), the menu button (side menu), the options button of the About toolbar (popover). The session and speaker
   detail screens open session 5 ("Migrating to Ionic") and speaker 1 (Burt Bear). A launch without such a link is left alone.
2. **Release build debug-signed and debuggable** (`original.patch`, `android/app/build.gradle`): the repository has no release
   keystore. Debuggable so the seed can write the Preferences file with `run-as`.
3. **The original's own native-build commands**: `npm ci`, `npm run build` (`ng build` with the default options of
   `angular.json`), `npx cap sync android`, `./gradlew assembleRelease`, as its `.github/workflows/capacitor-sync.yml` builds
   the web assets for the native projects. Not `ng build --configuration production` (the configuration of its web CI): that one
   turns on Angular's service worker, which in the WebView shows an "Update available!" toast at the bottom of the screen on
   some launches and not others (run 50367091401, light: on some screens in some captures, not in others). Compared with the
   first capture of each screen in run 50374600854 (the native-build commands), outside the toast band (rows 2146 to 2337),
   signup differs in 7 pixels, speaker in 6, menu in 143 and account in 10,078, every one of them by at most 8 of 255 in a
   channel except one account pixel; session and support differ by the hook's navigation timing (item 1), not by the
   configuration.
4. **Toolchain**: Node 22 (the runner's; the original asks for `^22.22.3`), Temurin JDK 21 (Capacitor 8), the runner's
   Android SDK with platform 36. Dependencies from the original's own `package-lock.json` (`npm ci`).

## Proof kind and setup

- Kind: app (`harness/contrib/pack-app.md`), Android, `rwa prove` with the replica comparator and element frames.
- Device: hosted `ubuntu-latest`, Android emulator API 34 `google_apis` x86_64, profile **pixel_6** (1080 x 2400, 420 dpi,
  411.4 x 914.3 dp), the emulator image's own Android System WebView, `.github/workflows/android-proof.yml`, the original built
  in the job by `examples/ionic-conference-expo/original/build-original.sh` (`original_build`). Emulator captures only.
  Light and dark: separate runs (`appearance`), font scale 1.0, the emulator's locale (en-US) and time zone.
- Data: `examples/ionic-conference-expo/seed/seed.mjs` writes the same state into both apps before every session and every
  flow: logged in as the fictional "Jordan Lee" (`hasLoggedIn`, `username`), the tutorial not yet done, no appearance picked.
  The original keeps it in Capacitor Preferences (`shared_prefs/CapacitorStorage.xml`); the port keeps the same keys in
  AsyncStorage (`databases/RKStorage`). Everything else comes from the bundled `data.json`, which the port bundles unchanged.
- Network: the account screen loads its avatar from `https://www.gravatar.com/avatar?d=mm&s=140` (the generic silhouette).
  The port loads the same URL. It is the only network request of a registered screen; the map, which needs map tiles and
  marker images from the network, is not registered.

## What the original's captures show (original against itself)

Config: `examples/ionic-conference-expo/original-check/rewrite-anything.config.json` (the original on both sides), noise floor
with 3 captures per screen in the first run, 5 in the later ones.

- Run 50367091401 (light, production configuration, 3 captures): the service-worker toast (build-time edit 3) on some
  captures, the filter modal and the popover not opened (the hook's selectors matched nothing), and pages that moved between
  captures.
- Runs 50374600854 (light) and 50374614638 (dark), the original's native-build commands: no toast. The filter modal and the
  popover open (18 and 6 elements, not the 42 and 18 of the screens under them). In dark every screen's 5 captures score 100 %
  ink and 0 px largest cluster, but signup's proof capture (taken separately from the 5) scored 49.69 % against its reference.
  In light, login and signup showed the whole page lower in 1 capture of 5 and support in 2 of 5 (2 to 52 px). Cause: the hook
  navigated while the start-up page (`/tutorial`) was still sliding in, and the second transition cut the first one short. The
  hook now waits for the start-up page to enter (item 1). The photos (speaker, about) differ between captures by at most 16 of
  255 in a channel (image rasterisation); the judge scores those pairs 100 % ink, 0 px.
- Runs 50382248289 (light) and 50382263375 (dark), the hook waiting for the start-up page, plus the four flows on both sides:
  every screen's 5 captures 100 % ink, 0 px. Two problems left: in light the About popover opened over its button in the proof
  capture and under it in the 5 noise captures (the hook pressed while the page was still sliding in), and `logout-login` stopped
  after its fourth checkpoint (`hideKeyboard` presses Back when no soft keyboard is up: the emulator has a hardware keyboard).
  The hook now presses after the page has entered; `hideKeyboard` was removed from the flow.
- Runs 50393282325 (light) and 50393296410 (dark): the hook as registered, four flows. Noise floor with 5 captures:
  every registered screen scores 100 % ink, 0 px largest cluster, 0 dp frame delta between every pair of captures, in both
  appearances, except speakers in light: 99.98 % ink, 0 px between its first capture and the other four (7,907 pixels in the
  first speaker photos, rows 387 to 491, columns 95 to 199, median 2 and at most 54 of 255 in a channel: the same JPEG drawn a
  second time). The proof of the original against itself passes all 12 registered screens in both appearances. In dark the
  proof's reference capture of the tutorial differs from the noise captures in 9 pixels of the navigation-bar handle (rows
  2364 to 2372, 1 of 255), which the driver masks. All four flows reach every checkpoint on both sides, and
  all 16 checkpoints pass original against original, in light and in dark (32 of 32).
- Runs 50415326935 (light) and 50415338230 (dark), the same build, two flows added for an error state and an empty list
  (contrib.pack.11): every registered screen 100 % ink, 0 px over 5 captures in both appearances (in dark the reference
  captures differ from the noise captures only in the 9 navigation-bar handle pixels). `favorites-empty` passed on both sides;
  `logout-login`, extended with the required-field errors, stopped on both sides after them: with the errors shown, the WebView
  no longer exposes the fields by their labels (`Username` is not in the tree). Runs 50421979198 and 50421988310 tried a tap
  on the field above each error text; the second tap found nothing. So `logout-login` went back to its run-50393282325 version
  and the errors became their own flow, `login-required`, ending on them. Runs 50425179230 and 50425188321 ran only the
  tutorial screen: the flows ran (light: `logout-login` stopped on the original after its first checkpoint, with no step in the
  Maestro log; all others on both sides) but were not judged, because a run without the full screen list writes no proof report.
- **Runs 50427949035 (light) and 50427956876 (dark): the build, screens and flows as registered.** Noise floor with 5 captures: every registered screen 100 % ink, 0 px largest
  cluster, 0 dp frame delta in both appearances, except dark speakers at 99.96 % ink, 0 px (one capture's speaker photos, rows
  387 to 1146, columns 95 to 199, at most 54 of 255). The about photo was drawn two ways in both appearances (1 of 5 noise
  captures in dark; the proof's reference in light), up to 24 of 255, which the judge scores 100 % ink, 0 px. The original
  against itself passes 12 of 12 screens in both appearances, and all six flows pass on both sides: 19 of 19 checkpoints in
  light, 19 of 19 in dark (38 of 38).
- **The About popover is not a registered screen.** Opened by the hook (a `click()` on the options button), its place still
  varied in dark run 50393296410: in 2 of 5 captures its top edge is at row 265, in 3 at row 357 (85.85 % ink between them;
  the other differences of those captures are in the photo band, rows 128 to 740). Likely cause, not verified: 92 px is 35 CSS
  px, inside the 40 px a material design page slides up when it enters (`OFF_BOTTOM = '40px'`, 280 ms,
  `utils/transition/md.transition.js` of `@ionic/core` 9.1.0); the hook's wait ends once no page carries `ion-page-invisible`,
  which Ionic removes when a transition starts (`beforeRemoveClass`), and the About page sits in the tabs page's own outlet, so
  a second transition may start after that check and the 500 ms that follow it. A tap in the `about-popover` flow comes after `waitForAnimationToEnd`, on the settled button: checkpoint 02-popover
  passes original against original in runs 50382248289, 50382263375, 50393282325 and 50393296410. So the popover is judged
  only as that flow checkpoint. The hook still knows the `about-popover` link (the build is the one of these runs); no screen
  uses it.

Facts of the original the port must keep (from its source and these captures):

- Android draws Ionic's material design mode: 56 dp toolbars with a shadow, the bottom tab bar on the tab pages, a full-height
  side menu over a dimmed page, a full-screen filter modal, a popover under the options button.
- The status bar is hidden by the app (`StatusBar.hide()` on start, `app.component.ts`).
- The tutorial opens first on every start until "Skip" or "Continue" is pressed (`ion_did_tutorial`); the seed leaves it unset.
- Favourites are kept in memory only (`UserService.favorites`): they are gone after a restart.

## What will be compared

Screens (first viewport), light and dark: 12 screens, **24 results**.

| Id | Route | State | Why it matters |
|---|---|---|---|
| tutorial | `/tutorial` | the first slide, the Skip button | images, centred text with bold runs |
| schedule | `/schedule` | the schedule list: group dividers, sessions with track bars, filter chips, the share button, the tab bar | the main list, track colours, the tab bar |
| schedule-filter | `/schedule-filter` | the filter modal: favourites toggle, ten checked tracks, footer buttons | a modal with a toggle and checkboxes |
| menu | `/menu` | the side menu open over the schedule: conference pages, account (logged in), appearance radio group, tutorial | a drawer with selected item and section headers |
| session | `/session` | session 5: title, track, description, time and place, five action rows, the favourite and share buttons | long wrapped text, a detail page in the tab stack |
| speakers | `/speakers` | the speaker cards with avatars and their sessions | cards, round images |
| speaker | `/speaker` | speaker 1: header photo, name, biography, three social chips | a header without a toolbar background, chips |
| about | `/about` | the about page over the venue photo: text, location select, date, wifi | a page under a transparent toolbar, a select |
| login | `/login` | the login form: logo, two filled inputs, two buttons | form fields with stacked labels |
| signup | `/signup` | the signup form | a second form |
| support | `/support` | the support form: a six-row text area and the submit button | a text area |
| account | `/account` | the account page of the seeded user: avatar, name, five rows | an inset list, a network image |

Behaviour: six Maestro flows (`examples/ionic-conference-expo/flows/`), judged by `rwa flows run` in the same hosted runs
(`flows` input), each checkpoint like a screen, light and dark:

| Flow | Checkpoints |
|---|---|
| [tutorial-to-session.yaml](../../../examples/ionic-conference-expo/flows/tutorial-to-session.yaml) | 01-tutorial, 02-schedule, 03-session, 04-favorite, 05-schedule-star |
| [filter-tracks.yaml](../../../examples/ionic-conference-expo/flows/filter-tracks.yaml) | 01-filter, 02-angular-only, 03-schedule-filtered |
| [logout-login.yaml](../../../examples/ionic-conference-expo/flows/logout-login.yaml) | 01-menu, 02-menu-logged-out, 03-login, 04-filled, 05-schedule |
| [about-popover.yaml](../../../examples/ionic-conference-expo/flows/about-popover.yaml) | 01-about, 02-popover, 03-support |
| [favorites-empty.yaml](../../../examples/ionic-conference-expo/flows/favorites-empty.yaml) | 01-no-sessions (the empty list), 02-all-sessions |
| [login-required.yaml](../../../examples/ionic-conference-expo/flows/login-required.yaml) | 01-required (signed out, both fields required) |

19 checkpoints per appearance: **38 flow results** next to the 24 screen results.

## Pass criteria

- A screen or checkpoint passes only with the default Android thresholds of `rwa prove` (ink match against the original, solid
  diff clusters, element frames): no waiver, no mask, no flat colour, no threshold change. The status and navigation bars are
  masked by the driver as for every Android proof.
- The noise floor of the original is measured in the same runs (`noise_floor`, 5 captures, as in the runs above).
- The first viewport of each screen is what is judged; a screen whose capture of the original does not settle fails.
- The application passes with **24 of 24 screens and 38 of 38 checkpoints**, no failed step. Otherwise it fails and is reported
  with the numbers as they are. The first complete run of the port is kept before any fix.
- A checkpoint or screen may be left out only by the A/A rule of `docs/flows.md` (the original disagrees with itself in at least
  5 runs per appearance, published as a dated amendment before it is used).
- The ledger run is the light, all-screens run on `main` with the original built in the job by the committed script.
- No comparator, driver, threshold, screen list, route or flow change after the port starts; a necessary one is a dated
  amendment below.
- The port is written from the original's source (its templates, styles, TypeScript and `data.json`), the source of its
  dependencies at the locked versions (`@ionic/core` 9.1.0 styles and components, ionicons 8.1.1 SVGs) and the pack's files.
  No coordinate, size, colour or text value read from a capture of the original or from the judge's output goes into the port.
  A port that only draws the screens without the original's behaviour does not count.

## Planted defects (fixed now)

Each is a build-time switch of the port (`RWA_DEFECT=<id> ./build.sh`), built and proved alone on the screen it touches, light.
Caught = that screen does not pass AND the failure points at the defect: a reason names the element, or a solid diff cluster
overlaps the region listed in `examples/ionic-conference-expo/defects.json` (`scripts/android-defects.mjs`, with the guards of
#646 and #649: a capture of another app or a defect build identical to the faithful one scores error, never caught). Scored
only where the faithful port passes the screen; elsewhere "other finding only" (`scripts/app-defects-md.mjs`).

| Id | Screen | Defect |
|---|---|---|
| d01-track-bar | schedule | Ionic Tooling's track bar in the Ionic colour instead of the Tooling colour |
| d02-time-dash | schedule | session times joined by a hyphen instead of an em dash |
| d03-favorites-chip | schedule | the Favorites chip drawn selected |
| d04-food-unchecked | schedule-filter | the Food track unchecked |
| d05-favorites-toggle | schedule-filter | the Favorites only toggle on |
| d06-menu-selected | menu | Speakers highlighted instead of Schedule |
| d07-menu-order | menu | Support above Account |
| d08-session-location | session | the location line not shown |
| d09-session-track-colour | session | the track name in the medium grey instead of the track colour |
| d10-speaker-title | speakers | the first speaker's title not shown |
| d11-speaker-avatar | speaker | the speaker photo 60 dp instead of 70 dp |
| d12-about-date | about | the conference date one day later |
| d13-about-location | about | the location select on Austin, TX instead of Madison, WI |
| d14-signup-colour | login | the Signup button in the primary colour instead of light |
| d15-support-rows | support | the message field 5 rows high instead of 6 |
| d16-account-bold | account | the user name in bold |
| d17-tutorial-skip | tutorial | Skip in the medium grey instead of the primary colour |
| d18-signup-button | signup | the Create button not full width |

## Not compared

- The map page (OpenStreetMap tiles and unpkg marker images over the network); the port carries it as far as the page and its
  list of locations, unjudged.
- The production web configuration of the original and its service worker (build-time edit 3); the web and PWA builds.
- Scrolling below the first viewport, swipe gestures (the sliding favourite options of a session row, the tutorial slides),
  the search bar, the date popover and the location select of the About page, the share button's social list, the toasts and
  alerts of the account and support pages, the external links (they leave the application), haptics.
- Page transitions and other animations between checkpoints; the splash screen.
- Other languages, RTL, font scale, rotation, tablets (the split pane shows the menu beside the page from 992 px), iOS (the
  original's iOS project needs CocoaPods and Xcode; not attempted in this proof), a physical phone.

## Amendments

<!-- Empty until the port starts. Each change after that: date, what changed, why. Never change a criterion to fit a result. -->
