# Pre-registration: react-native-to-expo

Written 18 December 2026, before any port file exists. The original was built and captured on the hosted emulator to
choose the screens, to check that each one is reached and stable, and to check the flows (runs listed below). The port
is not written yet: no port file is in this repository and none was built or captured.

Why: the first proof of the `react-native-to-expo` pack. An old bare React Native CLI application (its own `android/`
and `ios/` folders, hand-linked and autolinked native modules, JSC, React Navigation 5, AsyncStorage from the community
package) moved to a current Expo application (Expo SDK 58, React Native 0.88, Hermes, the New Architecture,
Continuous Native Generation with config plugins instead of hand-edited native folders, Expo modules instead of
community native modules).

## Application

- Repository: https://github.com/kreativzirkel/coronika
- Commit: `89885e8748114d802a6c0f79f465f085d1cb104c` (22 December 2020, version 2.1.1, the repository's last commit)
- Licence: MIT, `LICENSE.md` at that commit (read; copyright 2020 Kreativzirkel). Copied as `examples/coronika-expo/LICENSE-original`.
- What it is and who uses it: coronika, a private contact diary from 2020 (people and places met per day, kept on the phone only),
  published on Google Play and the App Store by Kreativzirkel (https://coronika.app); 17 stars, 218 commits, 17 languages.
- Size: about 16,000 lines of JavaScript; a stack of 20 screens over a five-tab navigator, 12 modals; React Native 0.63.4,
  React 16.13, React Navigation 5 (stack + bottom tabs), Redux with redux-persist on `@react-native-community/async-storage`,
  `react-native-push-notification`, `react-native-contacts`, `react-native-fs`, `react-native-share`, `react-native-localize`,
  `react-native-splash-screen`, `lottie-react-native` 3, `react-native-svg` 12, custom fonts linked by `react-native.config.js`,
  light and dark (it follows the system). JSC, Hermes off. Target SDK 29.
- Candidates you looked at and why you did not use them (GitHub searches for permissively licensed bare React Native apps with
  `react-navigation-stack`, `react-navigation-tabs` or `@react-native-community/async-storage` in `package.json`, ranked by stars):
  - `IamIntrovert/Introvert` (MIT, RN 0.61.5, React Navigation 4): its AsyncStorage dependency is an unpinned GitHub ref and it
    ships Bugsnag; kept as the second candidate.
  - `hrahul2605/todo` (MIT, RN 0.62): already an Expo bare-workflow app (`react-native-unimodules`, `expo` 38), not a CLI app.
  - `croma-app/huehive-mobile-app` (MIT): ejected Expo (unimodules) at 0.61, later versions need sign-in, ads and purchases.
  - `JoelGoalsWon/dontwaste-today` (MIT, RN 0.63): Firebase sign-in and Firestore on every screen.
  - `djunicode/inventory-management-rn` (MIT, RN 0.61): every screen loads from its own server.
  - `Path-Check/safeplaces-dct-app`, `covidgreen/covid-green-app`, `codeforpublic/SQUID`: public-health organisations' branded apps.
  - `Illu/moonwalk`, `azhavrid/movie-swiper`: need a live web API (launch data, a movie database key).
  - `kreativzirkel/coronika`: offline, several screens and states, many native modules, light and dark: chosen.
  None of the others was built or captured. Not in this repository before: no earlier proof, example or pack uses coronika.

## Build-time edits to the original (`examples/coronika-expo/original/`)

None changes how a screen looks or behaves. Each is listed again in the port's mapping notes.

1. **Route hook** (`original.patch`, `src/rwaRoute.js` and four lines in `Splash.jsx`, plus a `VIEW` intent filter for
   `coronika://` in the manifest). After the Splash screen has decided to open the app (the same decision, the same 1 s wait),
   a `coronika://<screen>[?day=<n>]` launch link navigates to that screen with the same `navigate` calls and the same Redux
   action the app's own buttons use (`setTimestamp` of the Day screen for `day` and `encounter`, like the add-entry tab button
   and a tap on a day). Without a link nothing changes.
2. **Release build debug-signed and debuggable** (`original.patch`): the upload keystore and its password (read from the macOS
   keychain with `security`) are not public. Debuggable so the seed can write the AsyncStorage file with `run-as`.
3. **`firebaseMessagingVersion = "21.0.1"`** (`original.patch`): `react-native-push-notification` 6.1.3 asks for
   `firebase-messaging:+`, which today resolves to a 2026 release that Android Gradle plugin 3.5 cannot consume. 21.0.1 is the
   release that was current on the day of the pinned commit.
4. **Lockfile** (`package-lock.json.gz`, gzipped so security scanners do not read the 2020 tree as this repository's dependencies): the repository has none. Resolved once with
   `npm install --package-lock-only --before=2020-12-22T23:59:59Z` (only versions published before the pinned commit's day),
   installed with `npm ci --ignore-scripts`. The dev-only icon generator `@bam.tech/react-native-make` is deleted after install:
   its `sharp` binary no longer compiles, and the React Native CLI loads it as a plugin.
5. **Toolchain of 2020**, fetched pinned with SHA-256 checks: Node 16.20.2 (Metro 0.58), Temurin JDK 11.0.25 (Gradle 6.2,
   Android Gradle plugin 3.5.3), NDK r21e (the plugin strips native libraries with the GNU toolchains NDK 23+ no longer has),
   platform 29 and build tools 29.0.2. JCenter repositories are pointed at Maven Central by an init script
   (`jcenter-to-central.gradle`): JCenter redirects to repo1.maven.org, which answers hosted runners with 429.

## Proof kind and setup

- Kind: app (`harness/contrib/pack-app.md`), Android, `rwa prove` with the replica comparator and element frames.
- Device: hosted `ubuntu-latest`, Android emulator API 34 `google_apis` x86_64, profile **pixel_6** (1080 x 2400, 420 dpi,
  411.4 x 914.3 dp), `.github/workflows/android-proof.yml`, the original built in the job by
  `examples/coronika-expo/original/build-original.sh` (`original_build`). Emulator captures only, never mixed with phone captures.
  Light and dark: separate runs (`appearance`), font scale 1.0, the emulator's locale (en-US) and time zone.
- Data: `examples/coronika-expo/seed/seed.mjs` writes one AsyncStorage file (`databases/RKStorage`, key `persist:coronika`) into
  both apps before every session and every flow: 5 people, 3 places, 4 encounters on today and the 2 days before, a day marked
  "no encounters" 3 days ago, the welcome and hint screens marked as seen, all reminders off. Days are local midnights of the
  device clock, so both apps show the same dates in one run (the dates move with the run day, as in the app).
- The port keeps the storage format (`@react-native-async-storage/async-storage` reads the same file and table), so the same seed
  serves both.

## What the original's captures show (runs 50240544477 light, 50240549480 dark; original against itself)

Every registered screen below: the two noise captures are byte-identical in both appearances, and the original compared with
itself scores 100 % ink, 0 px largest cluster, 0 dp frame delta (light and dark). The About screen (a looping Lottie
animation over an intro slider) differed between its two light captures (98.87 % ink, 407 px) and is not registered.
Config of these checks: `examples/coronika-expo/original-check/rewrite-anything.config.json` (the original on both sides).

The flows were run on the original on both sides before this file was written: run 50245697612 (light) reached every
checkpoint of `open-day` and `add-encounter`; `new-person` stopped at its third step (the name field is labelled `name *`, the
selector said `name`). The selector was corrected and the `rwa-settle-insets` tag removed from the two flows whose checkpoints
are modal windows (a modal's content root never starts below the status bar, so the tag only waited 10 s and recorded
`settled: false`). Run 50249052426 (dark) ran the corrected flows: every checkpoint of all three on both sides. Facts of the original the port must keep:

- The diary list opens scrolled to its end (today at the bottom, the first row cut by the header).
- A new encounter starts at 12:00 AM to 12:00 AM (times 0), and the save button is drawn faded until a person or place is set.
- After saving from the add-entry tab the app returns to the diary, where today's count has gone up (2 to 3).
- Modals (react-native-modal) dim the screen and slide up from the bottom; the status bar stays visible above the dim.

## What will be compared

Screens (first viewport), light and dark: 13 screens, **26 results**.

| Id | Route | State | Why it matters |
|---|---|---|---|
| dashboard | `/dashboard` | the diary tab: the last 21 days, scrolled to today, counts per day, a "no encounters" day (0), days without data (-), the custom tab bar | the main list; `FlatList` scroll position, the tab bar and the fonts |
| day | `/day` | today: two encounters (a place and a person) with their times, the add-entry button | list rows, icons (unicons over `react-native-svg`), time formatting (JSC vs Hermes) |
| day-empty | `/day?day=5` | a day with no data: the empty texts and the "no encounters" action | an empty state |
| encounter | `/encounter` | the empty add-encounter form for today: person and place fields, times, toggles, the SVG mask icon, the disabled save button | a form; an SVG file imported as a component (`react-native-svg-transformer`) |
| directory | `/directory` | the persons tab: search field, tabs, five people sorted by last use, then by name | sorting and the search input |
| overview | `/overview` | totals for 21 days and the people met with their counts | aggregation across days |
| tips | `/tips` | the hygiene tips list | long text wrapping |
| menu | `/menu` | the menu list and the footer with the heart icon | stack screen opened over the tabs |
| settings | `/settings` | five reminder switches, all off | switches (notification settings ported to `expo-notifications`) |
| legal | `/legal` | the privacy tab of the legal screen | a tab view with long text |
| export | `/export` | the export screen before an export | text layout, the export action (`react-native-fs` + `react-native-share`) |
| ventilation | `/ventilation` | the ventilation timer, not started: the countdown circle at 30:00, duration and hours controls | an SVG countdown (`react-native-countdown-circle-timer`) |
| tip-not-feeling-well | `/tip-not-feeling-well` | a tip page with numbered circles and a collapsed "sources" box | a tip screen without animation |

Behaviour: three Maestro flows (`examples/coronika-expo/flows/`), judged by `rwa flows run` in the same hosted runs
(`flows` input), each checkpoint like a screen, light and dark:

| Flow | Checkpoints |
|---|---|
| [open-day.yaml](../../../examples/coronika-expo/flows/open-day.yaml) | 01-dashboard, 02-day, 03-encounter-edit, 04-day-again |
| [add-encounter.yaml](../../../examples/coronika-expo/flows/add-encounter.yaml) | 01-form, 02-select-location, 03-location-picked, 04-outside, 05-after-save |
| [new-person.yaml](../../../examples/coronika-expo/flows/new-person.yaml) | 01-directory, 02-new-person, 03-name-typed, 04-list |

13 checkpoints per appearance: **26 flow results** next to the 26 screen results.

## Pass criteria

- A screen or checkpoint passes only with the default Android thresholds of `rwa prove` (ink match against the original, solid
  diff clusters, element frames): no waiver, no mask, no flat colour, no threshold change. The status and navigation bars are
  masked by the driver as for every Android proof.
- The noise floor of the original is measured in the same runs (`noise_floor`, 3 captures).
- The application passes with **26 of 26 screens and 26 of 26 checkpoints**, no failed step. Otherwise it fails and is reported
  with the numbers as they are. The first complete run of the port is kept before any fix.
- The ledger run is the light, all-screens run on `main` with the original built in the job.
- No comparator, driver, threshold, screen list, route or flow change after the port starts; a necessary one is a dated
  amendment below.
- The port is written from the original's source and the pack's files. No coordinate, size, colour or text value read from a
  capture of the original goes into the port. The original's JavaScript is carried over and changed only where the platform
  change requires it; every change is in the port log.

## Planted defects (fixed now)

Each is a build-time switch of the port (`RWA_DEFECT=<id> ./build.sh`), built and proved alone on the screen it touches, light.
Caught = that screen does not pass AND the failure points at the defect: a reason names the element, or a solid diff cluster
overlaps the region listed in `examples/coronika-expo/defects.json` (`scripts/android-defects.mjs`). The faithful build must pass.

| Id | Screen | Defect |
|---|---|---|
| d01-today-border | dashboard | today's card border in the gray of the other days instead of the primary colour |
| d02-today-count | dashboard | today's encounter count one higher than stored |
| d03-time-24h | day | encounter times in 24-hour format instead of `h:mm A` |
| d04-no-check | day-empty | the check icon of "no encounters" not drawn |
| d05-outside-order | encounter | "inside" before "outside" |
| d06-save-enabled | encounter | the save button at full opacity although nothing is entered |
| d07-sort-name | directory | people sorted by name only, ignoring last use |
| d08-total-persons | overview | total persons counts only people met today and before yesterday (one fewer) |
| d09-tips-arrow | tips | the arrow of the third tip not drawn |
| d10-menu-order | menu | "legal" above "settings" |
| d11-switch-on | settings | the "remind 6x a day" switch drawn on |
| d12-legal-tab | legal | the "imprint" tab selected instead of "privacy" |
| d13-export-colour | export | "export now" in the text colour instead of the primary colour |
| d14-duration | ventilation | 15 minutes selected by default instead of 30 |
| d15-circle-size | tip-not-feeling-well | the number circles 4 dp smaller |
| d16-tab-case | directory | tab bar labels not lowercased |

## Not compared

- The About and Welcome screens (looping Lottie animations; About varied between two captures of the original), the Splash
  screen (shown 1 s), the "what's new" modal, the delete and hint modals, the time pickers, the date switcher.
- Scrolling below the first viewport, swipe gestures, the import of phone contacts (a system permission dialog), the PDF and CSV
  export output and the share sheet, scheduled notifications and what a notification tap opens, the running ventilation timer.
- Other languages (the app has 17), RTL (Arabic), font scale, rotation (portrait only), iOS (the original's iOS project needs
  CocoaPods of 2020 and Xcode 12; not attempted), a physical phone.
- iOS-only code paths of the original (KeyboardManager, the foundation logo on the Splash screen).

## Amendments

<!-- Empty until the port starts. Each change after that: date, what changed, why. Never change a criterion to fit a result. -->

### Amendment 1 (18 December 2026, before any comparison of the port with the original)

1. **When the port was written.** The first lines of this file say the port was not written yet. That was true of the
   repository, not of my scratch folder: while the pre-registration was in review, I copied the original's `src/` into a folder
   outside the repository and began the Expo changes (package versions, `app.json`, the module wrappers). Nothing of it was built,
   run or captured before this file was merged; its first commit and first build came after (#615 merged at 13:50 local time;
   the port's first commit is on `rn-expo/coronika-port`). The only captures of the original I looked at are the ones named above
   (original against itself, flows on the original). From them I also read the height and colour of the navigation-bar strip
   (63 px, black, light handle) while checking the captures; the port does not use those numbers: its strip is the system inset
   and its colour is derived from the platform in `mappings/system-bars.md` (system-bars.02).
2. **Defect d07-sort-name changes nothing on its screen.** The Directory screen lists people by name, not by last use (its list does
   not pass `orderByLastUsage`; the original's capture is alphabetical although Mia Hoffmann has the newest `lastUsed`). The defect
   is kept as registered and will be reported as it comes out, with this reason; no replacement is added.
3. **Two defect regions were one row low.** `defects.json` gave d01-today-border `[6, 760, 400, 75]` and d02-today-count
   `[324, 790, 65, 36]`; in the original's hierarchy today's row is the label at y 737 and the count at `[324,753][389,789]`
   (dp). Corrected to `[6, 727, 400, 72]` and `[324, 753, 65, 36]` before any defect ran. No other region changed.
4. **Launch check before the registered run** (`harness/contrib/pack-app.md`, contrib.pack-app.05): the port is built and opened
   on every registered route on the hosted emulator against itself (`examples/coronika-expo/port-check/`, the original neither
   built nor captured); the result is `examples/coronika-expo/LAUNCH.md`.
