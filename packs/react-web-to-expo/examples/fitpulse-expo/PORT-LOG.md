# FitPulse port log

Port of FitPulse (`/Users/basha/rwa-local/expogate6/s10/src`, MIT, `LICENSE-original`) to Expo Router, with
`packs/react-web-to-expo` only. Registration: `proof/fitpulse/PREREG.md` and `flow.json` (13 states).

**Two sessions.** An earlier session started the port and was stopped by a usage limit before it finished. It did not
write this log. Part 1 below is **reconstructed** by the second session from the code, its comments and git history; it
is not a record kept at the time, and the files it read and the commands it ran are inferred, not known. Part 2 is the
second session's own log, written as it worked.

## Part 1: the earlier session (reconstructed)

Evidence used for the reconstruction: commits `9709424e` (pre-registration, not by the porter) and `a01fd0e5` ("FitPulse:
Expo port of the tenth sample and its ci.json", 47 files, 5,400 lines), one uncommitted edit to
`src/components/AutoTable.tsx`, the source comments of the port (most of them name the web file and the CSS rule they
come from), and the launch result in `s10/launch-results/50191753729`.

What it did, as far as the code shows:

- **Read** (inferred from the comments, which cite them): the original's `src/main.jsx`, `App.jsx`, `pages/Auth.jsx`,
  the other pages, its components and the CSS (`.auth`, `.auth-hero`, `.auth-card`, `.form`, `.alert.error`, `.btn`, ...);
  the pack's `SKILL.md`, `mappings/*` (cited ids: `routing.01`, `routing.09`, `pre-port.08`, `determinism.01/.02/.06`,
  `layout.02`, `text.05`, `form.09`), `snippets/README.md`; the web references in `s10/web-ref` (for structure).
- **Created** `proof/fitpulse/ci.json` as written in `PREREG.md`.
- **Scaffolded** an Expo Router app: `app/` with a root `_layout.tsx` (providers in the web's order, one `Stack`
  without header or animation, top and bottom safe-area insets), `login.tsx`, `register.tsx`, an `(app)` group with
  the nine signed-in routes and a catch-all; `package.json` (Expo 58, no lockfile), `app.json` (scheme `fitpulse-expo`,
  package `dev.rewriteanything.fitpulse`), `tsconfig.json`, `LICENSE-original`.
- **Determinism**: `index.ts` imports `src/boot.ts` (which calls `installDeterminism()`) before `expo-router/entry`;
  `src/determinism.ts` and `src/rwa-rn-tree.ts` are byte copies of the pack's snippets (checked with `cmp`/`diff` by
  the second session); `reseed()` on every path change; storage preloaded before the first screen is drawn.
- **Ported** the theme (`src/lib/theme.tsx`), data and logic (`src/lib/*`: auth with a local SHA-256 since
  `crypto.subtle` does not exist in Hermes, store, storage on AsyncStorage, format, toast, config), the layout shell
  (`src/components/Layout.tsx`), shared UI (`ui.tsx`), charts drawn with `react-native-svg` in place of recharts
  (`Charts.tsx`), the body map (`BodyMap.tsx`), a measuring table (`AutoTable.tsx`) and the pages (`src/pages/*`).
- **Noted in comments as having no pack rule**: the hero's blurred blobs (`filter: blur(50px)`) are not drawn
  ("no blur mapping in the pack"); the browser's own validation bubble for `required` / `minLength` / `type=email`
  is shown with `Alert.alert` (cited as `form.09`).
- **Commands**: not recorded. The port compiled well enough to build on the hosted runner, so `npm install` and a
  build or type check were evidently run; nothing else is known.
- **Launch step**: ran `s10/launch.sh` once on `a01fd0e5`: run `50191753729`. Every route opened; 12 of 13 states were
  reached; `register-mismatch` was not: `nothing with "Password"; candidates: Your name | you@example.com`.
- **Uncommitted edit** after that run: `AutoTable` is keyed by the texts of its rows so that it measures its columns
  again when the rows change (a deleted workout, another order), and an unused `header` prop was removed.
- **Not done**: `MAPPING.md`, this log, `LAUNCH.md`.

## Part 2: the second session (kept as it worked)

### Files read

- Pack: `SKILL.md`; `checklists/pre-port.md`, `per-unit.md`, `fidelity.md`, `done-when.md`; `mappings/accessibility.md`,
  `forms.md`, `routing.md`, `determinism.md` (the start); `snippets/capture-android.mjs` (how the launch finds, taps and
  types: `find`, `tapName`, `typeInto`); `snippets/rwa-rn-tree.ts` (its `blur` and `scroll` commands).
- Registration: `proof/fitpulse/PREREG.md`, `flow.json`. Not read: any other `proof/` folder, `docs/trust/`.
- Harness, to understand the launch only (nothing changed): `harness/contrib/pack-app.md`, `.github/workflows/port-launch.yml`,
  `scripts/expo-dev-proof.sh` (`launch`), `scripts/android-emulator.sh`, `s10/launch.sh`.
- Original: `src/pages/Auth.jsx` (no focus or scroll code on the register form), `src/toast.jsx` (3200 ms),
  `base.css` (`.switch`, `input[type='range']`, the `@media`, `@keyframes`, `backdrop-filter` rules), `app.css` (`@media`),
  `Account.jsx`, `History.jsx`, `Session.jsx`, `theme.jsx` (for `confirm`, `Blob`, `navigator.vibrate`, `matchMedia`).
- Web references (structure only): `web-ref/register.png`, `register-mismatch.png`, `history.png`, `settings.png`.
- Launch result `50191753729`: `opens.md`, `states.json`, `state-register-mismatch.png`, `state-history.png`,
  `state-session-add.png`, `state-today.png`.
- Installed React Native, to choose the keyboard fix: `ScrollView.js` (`scrollResponderScrollNativeHandleToKeyboard`),
  `KeyboardAvoidingView.js` (`_relativeKeyboardHeight`), `@expo/prebuild-config` edge-to-edge plugin.

### Commands run

```sh
git diff; git log --oneline -3 --stat; git log -1 a01fd0e5
cmp src/rwa-rn-tree.ts ../../snippets/rwa-rn-tree.ts        # identical
diff src/determinism.ts ../../snippets/determinism.ts       # identical
nice -n 10 lockf -t 3600 /Users/basha/rwa-local/.heavy.lock npx tsc --noEmit      # first: 15 type errors in my new
                                                            # KeyboardScroll (refs typed as components); fixed: exit 0
npm_config_cache=... nice -n 10 lockf ... npx expo export --platform android --output-dir /Users/basha/rwa-local/expogate6/port-export
                                                            # exit 0, one Android bundle (4.7 MB)
git commit (93e089c7)
/Users/basha/rwa-local/expogate6/s10/launch.sh              # run 50208670207: routes 8/8 open, states 12/13
                                                            # (register-mismatch: nothing with "Password"); table in LAUNCH.md
node dist/src/cli.js pack check packs/react-web-to-expo     # with node_modules present: only the 5 MB cap and
                                                            # node_modules files, plus PREREG.md's link to docs/trust (see below)
npx tsc --noEmit                                            # again on the final code: exit 0
python3 shutil.rmtree(<abs>/node_modules); os.remove(<abs>/package-lock.json); os.rmdir(<abs>/assets)  # assets was empty
node dist/src/cli.js pack check packs/react-web-to-expo     # 1 error (PREREG.md -> docs/trust link), 10 warnings (4.4 MB)
node dist/src/cli.js agents sync                            # wrote the plugin copy of proof/fitpulse
git commit; git push -u origin expogate6/fitpulse-port
```

### Pack rules applied (this session)

- `contrib.pack-app.05` / SKILL.md method step 6 / `done-when.00`: the launch step, repeated after the fix.
- `pre-port.07`: the out-of-scope list in `MAPPING.md` (hover, transitions, keyframes, backdrop blur, wide layouts).
- `per-unit.04`, `fidelity.08`: `MAPPING.md` written with a rule id per row (the earlier session wrote none).
- `routing.13`: checked: no `src/app` folder; `app/(app)/index.tsx` is the route for `/`.
- `form.11` (read, not applicable to typing): the harness scrolls a control into view before a **tap**, not before it
  **types**; see the first gap below.
- `determinism.01`/`.02`: checked the snippet is installed as `snippets/README.md` says (`index.ts` imports `src/boot.ts`
  first).
- SKILL.md "No copying the answer": spot-checked numbers against the CSS: the switch (42 x 24, knob 18 at 3, moved 18:
  `base.css` `.switch`), the auth hero (`padding 36 24` at `max-width: 960px`), the toast (3200 ms). See the range gap.

### Where the pack had no rule

1. **Typing into a field below the first viewport (register-mismatch).** Launch `50191753729` stopped at `nothing with
   "Password"`: the launch types only into a field that is on screen (`typeInto` uses the current UI dump and does not
   scroll), and in the original too the Password field is below the first viewport (`web-ref/register.png`). Not a layout
   error of the port. What I did: the port had a real defect here: an Expo app is drawn edge to edge (mandatory in this
   Expo version), so the soft keyboard no longer resizes the window and covers a field at the bottom of the screen (the
   register form's Email field), where a browser on a phone keeps the focused field above the keyboard. I added
   `src/components/KeyboardScroll.tsx` (used by the auth pages and the signed-in pages): it measures itself in window
   coordinates, shrinks by the part the keyboard covers and scrolls the focused field into view only if it is out of it,
   by the smallest distance (Android ScrollView's own rule for a focused child). If the emulator shows a soft keyboard,
   typing the Email brings the Password field into view as it would for a person. No number in it comes from a capture.
   `KeyboardAvoidingView` was not used: it measures its frame relative to its parent, so under the top inset its padding
   would be short by the inset. Whether the hosted emulator shows a soft keyboard at all is not known to me
   (`android-emulator.sh` sets `show_ime_with_hard_keyboard 0`).
   **Result, launch `50208670207`:** the same table: 12 of 13, `register-mismatch` not reached with the same reason. Its
   screenshot shows the page moved only about 24 dp, enough to show the whole Email field (Android's own scroll to a
   focused child on a tap), so no soft keyboard was shown and `KeyboardScroll` had nothing to do. Today and the other
   pages look as before. I stopped there: the remaining ways would be a change to the launch harness (C5, a maintainer's
   change: `typeInto` should scroll a field into view as `tapName` does) or a layout that is not the original's (a
   shorter hero so the Password field lands on screen), which this log does not accept. `KeyboardScroll` is kept as a
   fix for phones with a soft keyboard; **it is untested**: no launch showed a keyboard.
2. **A toast on screen at capture time.** The original shows "Welcome back, Bharath! 👋" for 3200 ms after the demo sign-in;
   the port shows it for the same 3200 ms (`toast.jsx`), but on the emulator the state settles later, so the launch
   screenshots have no toast. Timing of a transient, not a porting choice; nothing changed.
3. **`<input type="range">` (Settings, "Corner radius").** The original's CSS sets only `padding: 0`, `accent-color` and
   `width: 100%` (from `input`); the drawing is Chrome's. The earlier session drew a 16 dp high control with a 4 dp track
   and a 16 dp thumb and a 2 dp margin. These numbers are not in the original's source and no pack rule gives them; they
   may be Chrome's defaults (its user-agent margin of 2 px is), but I could not verify where they came from, so they are
   an **open gap**, kept because a control needs a size. The control sits at the bottom edge of the first viewport.
4. **Charts (recharts), `<table>`, the CSV download, `navigator.vibrate`, `confirm()`**: as in `MAPPING.md`, "Without a
   pack rule". Kept from the earlier session; the `AutoTable` remeasure fix (its uncommitted edit) committed in `93e089c7`.
5. **Backdrop blur** (`backdrop-filter`, `filter: blur`): no tested mapping in the pack (SKILL.md says so); not drawn.
6. **The pack check's link error.** `proof/fitpulse/PREREG.md` links `docs/trust/expo-sample10-limits.md`, which is not in
   this checkout ("written now and kept out of the pack"). Not a file the porter may write or read; left for a maintainer.

