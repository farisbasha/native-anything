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

### Commands run

### Pack rules applied

### Where the pack had no rule

