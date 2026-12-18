# Web to Expo (structural check)

Experimental. This page says what has been measured and what has not.

## What it does

Web and native never match pixel for pixel: the text engines, fonts and system bars differ. So this mode
compares the two apps as element trees:

1. `rwa web capture <url|built-dir> --flow flow.json` opens the web app in headless Chrome with a phone-sized
   viewport (a device profile in dp), runs each state of the flow from a fresh page load, and writes
   `<state>.png` and `<state>.tree.json` (role, accessible name, text, frame, colours).
   The clock is frozen, `Math.random` is seeded, the time zone is fixed and animations are off.
2. The port is captured the same way on a phone: the neutral tree comes from `uiautomator`
   (`src/modes/app/structural/adapters/uiautomator.ts`), the screenshot from `adb`.
3. `rwa web compare <original-dir> <port-dir>` matches texts and controls by content and reading order and reports
   findings, each with the measured value, the tolerance and a fix hint: `missing`, `extra`, `text`, `role`, `order`,
   `relation`, `position`, `size`, `color`, `background`. Exit code 1 when any state fails.

Tolerances start from a platform floor (position 8 dp by edge, text size 15 %, control size 10 %, +4 dp,
colour distance 14). A state that one side (or a noise folder) did not capture fails; `--flow flow.json` names the states that
must be there. A noise run (`--noise <a>,<b>`, the same app captured twice) can only widen them.
Colours and text frames are read from the screenshots, the same way on both sides.

## What is proven

Ten samples (19 December 2026). Samples 1 and 2 were tuned on and do not count. Samples 3 to 10 were each pre-registered before the
port and run once: **one passed (the sixth, 3 static states) and seven failed**, so the pack stays experimental and nothing in this
section is a claim that web to Expo works. Samples 3 to 5 ran on one phone (Samsung SM-A226B, Chrome against Expo Go); samples 6 to 10
on the hosted emulator (`expo-dev-proof.yml`). The checker changed between samples (each change is named below), so the later runs are
not independent of the earlier ones. Details and numbers: [packs/react-web-to-expo/proof](../packs/react-web-to-expo/proof/README.md).

| Sample | Original | States | Result |
| --- | --- | --- | --- |
| 3 | habit-tracker | 5 | NO-GO, 3 pass |
| 4 | todomvc | 4 | NO-GO, 0 pass |
| 5 | gymlog | 5 | NO-GO, 2 pass |
| 6 | guarita-log | 3 | **GO, 3 pass** |
| 7 | Taskify | 14 | NO-GO, 3 pass |
| 8 | GroceryMart | 15 | NO-GO, 0 pass |
| 9 | AdminCore | 12 | NO-GO, 0 pass (the port never opened) |
| 10 | FitPulse | 13 | NO-GO, 0 pass |

The first two samples, as they were:

- **Sample 1**, [shiyi-math-practice](https://github.com/jackli01030/shiyi-math-practice) (MIT, one page, no router), Expo SDK 58.
  Five states, all pass; the same app captured twice has no difference on either side; ten seeded defects, all caught. The
  comparator was tuned on this sample (nine logged corrections).
- **Sample 2**, [reacttsnotpad](https://github.com/sherksiva/reacttsnotpad) (MIT, Vite, react-router, react-bootstrap, five routes,
  a dialog), ported with Expo Router, run with the comparator unchanged. Seven states: **none pass**, and the only finding left in
  every state is `role` (an anchor wrapping a button is a link plus a button on the web and two buttons in `uiautomator`).
  Coverage is 100 %, positions within 1.8 dp (one dialog at 7.9 dp of 8), text size within 3 %, colours within dE 2.
  Noise: web twice and Android twice, no difference. Seeded defects: 10 of 10 caught, each naming the element.

- **Sample 3**, [habit-tracker](https://github.com/thetanishquejain/habit-tracker), pre-registered, comparator unchanged: **NO-GO, 3 of 5 states pass** ([third sample](#third-sample-habit-tracker-no-go)).
- **Sample 4**, [todomvc-react-router-v7](https://github.com/mahito1594/todomvc-react-router-v7), pre-registered, checker unchanged: **NO-GO, 0 of 4 states pass** ([fourth sample](#fourth-sample-todomvc-no-go)).

So: text, order, geometry, size, colour and the noise floor generalised to a second app without changes; the role check did not,
because the Android tree has no link role.

### Role precision (comparator change after sample 2)

Sample 2 and the Next.js port ([nextjs-to-expo](nextjs-to-expo.md)) failed every state on `role` alone. The comparator now has a
**capability model for roles**: a tree source declares the roles it cannot tell apart (`capabilities.roleGroups`; Android
`uiautomator` declares `button` and `link`, and recordings made before the field existed get the same default from their source).
The two sides are compared at the coarsest precision both can express. A link that is a button in the port is then no finding but
an info note, "role precision limited by platform", in the report (`notes`, never part of the verdict). Roles the platform can express
are never merged: a control that becomes static text, a text box or a missing control is still caught. The consequence to know about:
**a link that turns into a button (or back) is not detectable against Android.** Web against web still compares full roles.

Because this change was made after seeing sample 2 and the Next.js port fail, neither counts as an independent test of the comparator
any more. Re-judged with the same captures (no new capture): sample 1 5 of 5 pass, sample 2 7 of 7 pass, Next.js port 4 of 12 pass (the others
fail on footer `relation` findings and the article page, see its proof). A planted-defect table on the recorded Android trees of all
three samples (`test/role-families.test.ts`: actionable to static text, actionable to text box, missing control, changed text, extra
text, shifted block, smaller control) catches every planted defect in every state. The independent test is a third app, below.

### Third sample: habit-tracker (NO-GO)

[thetanishquejain/habit-tracker](https://github.com/thetanishquejain/habit-tracker) (MIT, Vite 7, React 19, react-router 7, Tailwind, recharts, four routes with real navigation links, no backend), pinned, ported with the pack to Expo, **pre-registered before the first Android capture** ([PREREG](../packs/react-web-to-expo/proof/habit-tracker/PREREG.md)), run with the comparator, driver, adapter and tolerances of the role-precision change **unchanged**. Result: **3 of 5 states pass** (dashboard, habit-detail, stats), **2 fail** (new-habit: a text hidden behind the dialog is measured from pixels of the dialog; rewards: two inline `<strong>` spans are one node in React Native, plus a run-merge distance at exactly one line height). No state fails on `role`; the role note is recorded in every state. Android noise needed the text-size tolerance widened to 58 %. Seeded defects: 7 of 7 caught, the eighth (a link exposed as a button) is the documented undetectable case. The pre-registered criterion (all states pass with no comparator change) is not met, so the verdict is **NO-GO: the web to Expo showcase stays out of the launch set**. Numbers, causes, iterations and limits: [proof](../packs/react-web-to-expo/proof/habit-tracker/README.md).

### Fourth sample: todomvc (NO-GO)

[mahito1594/todomvc-react-router-v7](https://github.com/mahito1594/todomvc-react-router-v7) (MIT, pinned at `ad10150536a148c17f18a13c3e603c545a2fa600`), ported with the pack to Expo ([todomvc-expo](../packs/react-web-to-expo/examples/todomvc-expo)), pre-registered ([PREREG](../packs/react-web-to-expo/proof/todomvc/PREREG.md), with the amendment that replaced the hangman sample), run once with the checker, adapter, driver and tolerances **unchanged**. Result: **0 of 4 states pass** (empty, todos, active, completed). Causes: a port defect (no top inset, every item about 23 dp too high), visually hidden labels that the web driver lists as texts, and text frames that are layout boxes in the in-app tree source but drawn ink on the web side, which fails `size` in all four states even with the offset removed (a checker change, not allowed in the run). The pre-registered criterion is not met, so the verdict is **NO-GO**; no claim is made and the pack stays experimental. Not measured: iOS, scrolling, adding, editing or deleting a todo, the router. Numbers and causes: [proof](../packs/react-web-to-expo/proof/todomvc/README.md).

### Fifth sample: gymlog (NO-GO)

[training-gear/gymlog-react](https://github.com/training-gear/gymlog-react) (MIT, pinned at `b729f3364bbb9dd747f444395d0470811fa3ecca`, mock mode, five routes), ported with the pack ([gymlog-expo](../packs/react-web-to-expo/examples/gymlog-expo)), pre-registered before the port and any Android capture ([PREREG](../packs/react-web-to-expo/proof/gymlog/PREREG.md)), run once with the line-box checker of the fourth-sample fix, web twice and Android twice. Result: **2 of 5 states pass** (home, records); workouts, workout-detail and lessons fail, read from the trees as port fidelity (title and description joined in one text, name and muscle side by side instead of stacked) plus one possible checker design gap (inline siblings versus nested text). The first compare crashed on an emoji in a styled run and was fixed with tests (#236) before the same captures were judged. The criterion (every state) is not met: **NO-GO**, no claim, the pack stays experimental. [proof](../packs/react-web-to-expo/proof/gymlog/README.md).

### Sixth sample: guarita-log (GO, 3 of 3 states)

[joaoaquino-dev/guarita-log](https://github.com/joaoaquino-dev/guarita-log) (MIT, pinned at `95ae2cdb36581f5d9dec592198331c8f79436f62`,
React 19, Tailwind 4, three routes), pre-registered ([PREREG.md](../packs/react-web-to-expo/proof/guarita-log/PREREG.md)) before the port
existed, ported by a fresh agent that followed only the pack, run **once** on the hosted emulator with the checker and workflow frozen at
`74e763b`: home, new-shift and history all PASS, 100 % coverage, 0 findings, worst position 2.0 dp, worst text size 1 %, colour dE 0
([the run](../packs/react-web-to-expo/proof/guarita-log/run/README.md)). Limits: one small app, static first-viewport states, an emulator, Chrome
against Android. The pre-check of this sample found two faults in the checker's environment that were fixed before the freeze (colours in
oklch(), which Tailwind 4 uses and the web driver could not read: PR #256; `system-ui` drawn in a wider Linux font: PR #264).

### Seventh sample: Taskify (NO-GO, 3 of 14 states)

[nadeeem1/project-roadmap](https://github.com/nadeeem1/project-roadmap) (MIT, pinned at `dbbb5ff5a6d2c542203d7357886fbead82221fb7`, six routes,
14 states: two scrolled, four reached by typing or submitting a form, three dialogs), pre-registered
([PREREG.md](../packs/react-web-to-expo/proof/taskify/PREREG.md)) before the port, ported by a fresh agent from the pack alone, run **once** on
the hosted emulator judged by the pinned commit `9967f632`: analytics, dashboard and settings PASS, the other 11 fail
([the run](../packs/react-web-to-expo/proof/taskify/run/README.md)). Read from the trees afterwards: two checker faults (neighbouring badges are
joined into one text on the web side only, because the row join measures padded boxes on the web and text lines on the port; and an undrawn
space between React text nodes) and port faults (a select in another place, dialog buttons 24 dp low, a missing link, avatar and field). The
checker faults are reported, not fixed for the verdict.

### Eighth sample: GroceryMart (NO-GO, 0 of 15 states)

[ashish-kr09/GROCERY-MANAGMENT-SYSTEM-](https://github.com/ashish-kr09/GROCERY-MANAGMENT-SYSTEM-) (MIT, pinned at `f0e7e37f`, React 19,
react-router 7, 15 states), pre-registered ([PREREG.md](../packs/react-web-to-expo/proof/grocery/PREREG.md)) after the seventh sample's checker
fixes (#411) and the pack's no-copying rule (#420), ported by a fresh agent from the pack alone and audited for copied numbers, run **once**
judged by `5975246e` ([the run](../packs/react-web-to-expo/proof/grocery/run/README.md), 50081006297): **0 of 15**. Five states were not
reached (a tap by name found nothing; the capture script, fixed after the run in #476). In every reached state two things alone fail it: a
header link whose text is drawn by CSS `::before` (missing from the web tree; #480) and a title icon that is part of the text on the web and a
separate text in the port.

### Ninth sample: AdminCore (NO-GO, 0 of 12 states)

[AliAl-ojeely/admin-core](https://github.com/AliAl-ojeely/admin-core) (MIT, pinned at `4476552a`, React 19, HashRouter, 12 states),
pre-registered ([PREREG.md](../packs/react-web-to-expo/proof/admincore/PREREG.md)), ported from the pack alone and audited, run once
([the run](../packs/react-web-to-expo/proof/admincore/run/README.md), 50148417059): **0 of 12, the port never showed its first screen.**
Expo Router took the port's helper folder `src/app` as its routes folder, so every launch opened "Unmatched Route". A port fault the porter
could not see without a device; it is now a pack rule (`routing.13`), and porters launch their own port before a registered run
(`port-launch.yml`, `contrib.pack-app.05`).

### Tenth sample: FitPulse (NO-GO, 0 of 13 states)

[PreciousBharath/FITPULSE-SMART-WORKOUT-TRACKER](https://github.com/PreciousBharath/FITPULSE-SMART-WORKOUT-TRACKER) (MIT, pinned at
`b74bed34`, React 18, 13 states), pre-registered ([PREREG.md](../packs/react-web-to-expo/proof/fitpulse/PREREG.md), one disclosed amendment
to the install command, #546), ported from the pack alone, launched by the porter, run once
([the run](../packs/react-web-to-expo/proof/fitpulse/run/README.md), 50221958898): **0 of 13**, coverage 66 to 94 %. Most findings: the
original keeps its closed off-canvas sidebar in the page (readable by a screen reader) and the port unmounts it (120 of 192 missing items); the
top bar 8.7 dp higher, moving everything under it; icons not exposed as images; buttons stretched to full width; selects that are buttons in
the port; a welcome toast gone before the capture. One state was not captured (fixed after the run, #544).

### How text frames are measured (since the fourth sample)

The neutral tree can say where a text is (`textRect`, declared by `capabilities.textBox: 'lines'`): the bounding box of its laid-out
line boxes, measured by each side's own text engine. The web driver takes the client rects of the element's own text (and the text of its
inline children), widened to the CSS line height; the in-app React Native tree (`rwa-rn-tree`) takes the lines React Native reports through
`onTextLayout` (a gate-only wrapper around `Text`, see docs/rn-tree.md) plus the padding and border of the Text. Padding, a container
that stretches a Text to full width, or an input inside a `<label>` therefore do not count: a padded row is 384 x 59 in both
layout trees but its text is 196 x 29 starting at x=60. When **both** sides declare `lines`, `rwa web compare` compares those boxes and
keeps the declared colours (CSS colour, React Native style); the screenshot is then only read for painted boxes and controls. When one side
cannot say it (`uiautomator`: pixel-rounded frames, Text stretched to its container), both sides are measured as drawn ink on the screenshot,
as before. `--text-box lines|ink` forces one; the report names the mode per state.

Text the page draws for screen readers only (`sr-only`, clipped, 1 px, `font-size: 0`, off screen) is marked `visuallyHidden` by the
web driver. It is not visible text: the comparator leaves it out of texts and controls and requires its text to exist as an accessible
name (`accessibilityLabel`) in the port (`missing` finding "accessibility label ..." with a fix).

### Text structure: block elements and inline runs (since the fifth sample)

The rule for a port, and what the comparator does with it. **Keep the web's text-node structure**: separate block elements are separate
`Text`, an inline run is one `Text` with nested `Text`. Block elements are `div`, `p`, headings, list items and every flex or grid item
(CSS blockifies them, even a `span`). An inline run is two or more inline elements (`<strong>Title</strong> <span>description</span>`) under
a block that has no text of its own: they flow and wrap as one line, which is what a nested React Native `<Text>` does.

- The web driver writes such a run as **one text item** with `spans` and `inlineRun: true`; the inline elements stay in the tree with `spanOf`.
  Links, buttons, headings, images and `inline-block` atoms inside the run are items of their own and keep the block as it was (no run).
- When both sides can express spans (web driver, in-app tree) the comparator compares the run as one text and judges each span's weight, italic
  and colour (`span`, `color` findings). A port with two sibling `Text` instead of a nested one is a `missing`/`extra` pair; a port with one nested
  `Text` for two web blocks (stacked) is the same. With a source that has no spans (`uiautomator`) the run is dropped and the siblings are compared as before.
- A text that sits inside a control and is part of its accessible name belongs to the control. Two fixes made for this rule (both found
  re-reading the fifth sample): the name was normalised without commas (React Native joins child labels with ", "), the text was not, so any
  title with a comma was never recognised as part of its link; and "inside" was decided by the text's element box, so a `<label>` wrapping an
  input counted as inside the input. It is decided by where the text is drawn (its line box or ink).
- No tolerance moved. Recorded trees of the earlier samples compare as before; the fixtures and tests are `test/structural-inline-runs.test.ts`
  and `test/fixtures/web/inline-runs.html`. Rules for agents: `mappings/text-structure.md`, `stacking.md`, `forms.md` and
  `checklists/fidelity.md` in the pack.

### Declared look (web original against a native port)

A wrong weight, colour, border or placeholder, a lost `text-transform: uppercase` or a button without its label moves nothing, so
geometry alone does not see it. Both trees carry what the source asks the platform to draw (`capabilities.look`): the runs of a text
(size, weight, colour, background, italic, decoration, case, letter spacing), the painted box behind it (background, border, radius),
alignment, placeholder, the text or symbol on a control, the icon colour and the checked, selected, disabled and expanded states. The
comparator compares the declared values when one side is a web tree and the other is not. The limits (`src/modes/app/structural/look.ts`)
only absorb rounding: colour dE 3, font size 0.5 dp or 2 %, letter spacing 0.3 dp, radius 2 dp, border 0.5 dp.

- Adds findings, never removes one. Two web trees are never judged this way, and a recording made before this check has no declared
  look and is judged as before.
- The values are declared, not measured: the port reports its own styles. A style that React Native accepts and Android does not draw would pass.
- Not compared: shadow, ring and outline, gradients and background images, line height of a one-line text, pressed and focused styles,
  `aria-current` (React Native has no such state), and an ellipsis that hides only a little text.

### Hosted emulator: no phone needed (`expo-dev-proof.yml`)

`.github/workflows/expo-dev-proof.yml` runs the structural check for an Expo port on a GitHub-hosted runner: the web original at a pinned
commit in headless Chrome (twice), the port as a **debug APK** (`expo prebuild`, `gradlew assembleDebug`, x86_64) on the hosted emulator
sized to the 384 dp test phone (`wm size 1080x2408`, `wm density 450`), loading its development bundle from Metro with the in-app tree
source on (docs/rn-tree.md), captured twice, then `rwa web compare` with the noise runs. Steps are in `scripts/expo-dev-proof.sh`;
the capture script is `packs/react-web-to-expo/snippets/capture-android.mjs` (the same script drives Expo Go on a phone when
`RWA_APP_PACKAGE` is not set). Dispatch it with the `sample` input.

A sample is a file `packs/react-web-to-expo/proof/<sample>/ci.json`:

```json
{
  "web": { "repo": "https://github.com/...", "sha": "<40 hex>", "install": "npm ci --ignore-scripts", "build": "npx vite build", "dist": "dist", "device": "android-emulator-34" },
  "flow": "packs/react-web-to-expo/examples/<port>/flows/flow.json",
  "port": "packs/react-web-to-expo/examples/<port>",
  "androidPackage": "dev.rewriteanything.<port>", "scheme": "<expo scheme>",
  "device": { "width": 1080, "height": 2408, "density": 450 },
  "fieldNames": { "<css selector>": "<accessible name>" }
}
```

`web.device` is the browser window of the web capture, and it must be the app area of the device that runs the port. On the hosted
emulator that is `android-emulator-34`: 384 x 808 dp, the height between the 24.2 dp status bar and the 24.2 dp gesture inset (the run writes the
emulator's insets to `native-a/device-insets.txt`). Without it the web is captured at the A22 phone's 762 dp, and everything a faithful port centres
or anchors to the bottom lands 23 to 46 dp away: the seventh sample's dialogs were 23 dp low and its sidebar's bottom link fell below the
compared height, both reported as port faults before this was found. Samples registered before this field keep the A22 window.

A `tap` goes to the control with that accessible name in the app's in-app tree (uiautomator as a fallback), scrolled into view with a swipe
first, as the web driver scrolls before it clicks. After typing (key events) the script taps the field once more, so the device is back in
touch mode before the next launch: out of touch mode, Android gives the first focusable view the focus, and a horizontal table took it and
scrolled the page (eighth sample, diagnostic run 50095674841).

**The porter's launch step** (`.github/workflows/port-launch.yml`, `scripts/expo-dev-proof.sh launch`): the port only, built and installed as in a
run, every route of the flow opened and every state reached by its flow, screenshots plus `opens.md` / `opens.json` / `states.json`
(`RWA_LAUNCH_ONLY=1` of the capture script). The original is never built and nothing is compared. A port is launched this way before its
registered run, and the table goes into the sample's `LAUNCH.md` (`contrib.pack-app.05`).

Both sides are captured in the light colour scheme. Every state starts the app with empty storage (`pm clear`), in UTC, and Metro runs with the clock and the random seed of the web driver
(`EXPO_PUBLIC_RWA_NOW`, `EXPO_PUBLIC_RWA_SEED`; the port installs `snippets/determinism.ts`). A flow can `scroll` to an offset and `blur` a field; both
are done inside the app by the tree source. A state that cannot be reached leaves `<state>.failed.json`, does not stop the others, and fails the comparison.

`judge_ref` pins the judge: the whole tree is checked out from that commit before anything is built, and only the port folder and the
folder of the sample file (`ci.json`, the flow) come from the run's own ref (`scripts/expo-judge-pin.sh`). The pin then checks that
everything else equals the judge commit and that the port's `src/rwa-rn-tree.ts` is the judge's snippet byte for byte, and refuses the run
otherwise. `judge.json` in the artifact records the judge commit, the run commit, the hashes of the in-app tree source and of the flow, and
whether the workflow file is the same at both (it cannot replace itself while it runs). A pre-registered run names its judge commit and its
flow hash; the run is valid only if `judge.json` shows both and the workflow is the judge's.

Emulator captures are recorded as emulator captures (runner image, API 34 google_apis x86_64, software rendering) and are never mixed with
the captures of a physical phone in one comparison. Two settings keep the two sides comparable: the emulator profile is `pixel_2` (the
Pixel 6 profile has a camera cutout, which makes the top inset 45 dp instead of the 24 dp status bar), and the web original is drawn in
Roboto (Android's sans-serif and system-ui; a Linux runner would use DejaVu or Noto, 10-20% wider, so lines would break differently for
a reason that has nothing to do with the port). First run on gymlog, unchanged port: 4 of 5 states pass (home, workouts, records,
lessons), workout-detail fails on the known name-and-tag wrapping fault ([`proof/gymlog/hosted-emulator`](../packs/react-web-to-expo/proof/gymlog/hosted-emulator)). The workflow is a report, not a gate (`continue-on-error`). To add a sample, add its
`ci.json`; `test/expo-dev-proof.test.ts` checks the file against the repository.

### Seeded defects: what the check sees and what it does not

`packs/react-web-to-expo/proof/<sample>/defects.json` lists source-level porting mistakes (one find and replace in the port each, the state it shows
in, the finding that is expected and the element it has to name). Dispatch the workflow with `defects: true`: after the normal capture each
mistake is planted, its state is captured and the source is restored (`scripts/expo-defects.mjs`). The table says `caught` (the expected kind of
finding on that element, and not in the clean pair), `other finding only`, `missed`, or `error` when the state was not captured: an error is
never counted as caught. It also counts the changed pixels, so a planted mistake that changes nothing on the screen is recognised. To add
a mistake, add an entry; `test/expo-defects.test.ts` checks that every `find` occurs exactly once in the port.

## The pack

[`packs/react-web-to-expo`](../packs/react-web-to-expo) holds the method for an agent, mappings from CSS and
DOM to React Native with their evidence, and the example port with the gate scripts. It is experimental and
not shipped in the npm package.
