# Changelog

## Unreleased

- **GitHub Action** (`action.yml`): checks a parity report (v0) or runs `rwa parity` (api or app mode) first, posts or
  updates one sticky pull request comment per report (summary table, worst findings with fix hints, board link),
  uploads the HTML board as an artifact, sets a commit status and fails at `fail-on` (high, medium, any, none).
  Dogfooded on the committed Streakly and Gin vs Express reports in CI. Docs: `docs/ci.md`.
- `rwa ci check <report>` (validate, summarise, write the comment body; exit 2 over the threshold) and
  `rwa badge <report>` (shields-style SVG and shields.io endpoint JSON: `parity 5/5 PASS`, `api parity 42/385`).
  Committed badges in `docs/badges/`, checked for staleness in CI (`scripts/badges.mjs --check`).
- CI tiers: tier 1 also runs `pack check --strict` on verified and stable packs; new tier 2 workflow
  (`proofs.yml`, `scripts/check-proofs.mjs`) re-validates the proof every pack points at when packs, proofs or the
  schema change.
- **MCP server: `rwa mcp`** (stdio, zero extra dependencies). Tools `assess`, `inventory`, `parity_app`
  (one screen or all; progress per screen, cancellable), `parity_api` (progress, cancellable, `plan`), `report_summary`
  (compact findings, highest severity first, fix hints), `pack_list`, `pack_show`, `waivers_audit`; resources
  `rwa://report/latest` and `rwa://packs`. Long runs go through the CLI as a child process, so the server and the
  command line cannot disagree. Tested with a fake transport (`test/mcp.test.ts`) and a scripted smoke test
  (`npm run smoke:mcp`, in CI) that spawns the real server and calls every tool on fixtures, including a real
  `parity_api` run against two loopback backends.

- **Posters**: `rwa poster <pack>` draws a pack's poster (SVG, dark or light) from `poster.json` and the numbers of its proof report. `node scripts/posters/build.mjs` regenerates the README hero (animated: screens go red to green), the pack, API and trust posters and the docs social cards from the committed reports (`--check` finds stale ones); `scripts/posters/render.mjs` rasterises the PNGs with headless Chrome. `poster.json` no longer carries icon, colours or a badge string: numbers are never typed by hand.
- **Android driver (alpha)**: `"platform": "android"` in the config runs the parity loop on a device over adb
  (`rwa doctor --platform android`, `rwa capture`, `rwa parity`, `rwa seed`, `rwa shutdown`). Install, cold
  start with a route extra or a deep link, `exec-out screencap` until stable (blank and splash frames rejected, a lock screen
  stops the run), uiautomator element frames in dp, scale and system bar heights read from the device,
  night mode / font scale / demo mode set and restored. Compose profile and Release-APK build profile for
  Expo apps. Docs: `docs/android.md`.
- **`expo-to-compose` pack (experimental)** and the Streakly port to Jetpack Compose (`examples/streakly-compose`),
  measured on a Samsung Galaxy A22 5G: 0 of 5 screens pass (ink 84.96 to 97.57%, Today is "close"), the original
  compared with itself scores 100%. Layout rules from the runs: RN's rounded font size and line box, pixel-snapping
  drift, Pressable labels, field labels, minimum touch target. Driver additions that came from it: system bar
  heights from `dumpsys window`, pages covered by a front-most page dropped from the frame check, on-device noise floor.
- `rwa report both <ios-dir> <android-dir>`: the both-natives board (one app, SwiftUI and Compose, each measured
  on its own platform). The HTML board labels follow the platform.
- **Docs: how the judge is tested** (`docs/trust.md`) and a README "Trust card" section with the real catch rate,
  generated from `docs/trust/selftest.json`; CI fails when the numbers in README.md or docs/trust.md are stale
  (`rwa selftest --docs`). Live simulator noise-floor run is marked pending.
- **Judge fix from the self-test: flat surface colour.** A whole background (or card fill) in the wrong shade used
  to pass, because pixelmatch forgives colour deltas under its threshold and flat colours are excluded from the
  ink score. The pixel comparator now also clusters flat pixels (uniform 5x5 in both captures) that differ by more
  than the flat-colour tolerance (6 levels); a cluster above `maxClusterPx` fails the screen (`pixel.surfaceClusterPx`).
  All 32 recorded Streakly run verdicts are unchanged. Self-test catch rate 63.5% to 71.3%.
- **Waiver audit**: `rwa waivers audit [--config f] [--report f] [--strict] [--json|--md]` lists every allowance a
  parity proof relies on: the judge's built-in rules and tolerances (text-box rule, flat colours, pixelmatch threshold,
  anti-aliasing, erosion, system chrome, unjudged extras, first viewport), what the config declares (flat colours,
  masks, ignored labels, threshold overrides) and a project ledger (`waivers` in the config) for calibrated offsets.
  Exit 1 when anything lacks a real justification, an offset is gone from the source, or evidence runs do not match
  the recorded numbers. CI audits the Streakly proof (two calibrated offsets, verified against 32 recorded runs in
  `examples/streakly-swiftui/trust/runs/`).
- **Judge self-test (app mode)**: `rwa selftest` plants 27 deterministic defects (shifts, colours, dropped or
  swapped rows, truncation, font weight, icons, corner radius, safe-area insets, off-by-one lists, accessibility
  labels) in recorded Streakly captures, runs the production comparators and writes a catch-rate table
  (`docs/trust/selftest.json`, `selftest.md`, `trust-card.svg`). Reports misses and false alarms honestly; CI
  fails when the committed result is stale or the catch rate drops. Recorded captures live in
  `examples/streakly-swiftui/trust/` (no simulator needed).
- **Noise floor (app mode)**: `rwa parity --noise-floor [--captures n] [--offline]` captures each original state
  N times (default 3), compares every pair with the judge's own pixel and frame comparators, and derives
  per-mode thresholds (light/dark): defaults are never tightened, only loosened as far as the floor requires;
  an original too unstable to judge keeps the defaults and is listed. Works offline on recorded captures in
  `<out>/noise/<mode>/<screen>/<nn>/`. `rwa parity` applies a measured floor; `rwa report convert --noise f`
  fills `noiseFloor` in the v0 report (new optional fields: mode, captures, pairs, worstClusterPx,
  worstFrameDeltaPt, unstable, items, thresholds). Streakly stays `not-measured` until a live run.
- **API mode (alpha)**: `rwa parity api` replays one corpus against an OLD and a NEW backend, each from a clean
  reset, and diffs responses, database state, side effects and access, in a v0 parity report (boundary `api`)
  plus `findings.json` for agents and an HTML board. Docs: `docs/api-mode.md`.
  - Config `rewrite-anything.api.json` (or an `api` section of the main config): base URLs with start/stop/reset
    commands, corpus sources, normalisation rules, per-side DB mapping SQL, sinks, roles, waivers.
  - Corpus: Bruno collections, Postman v2.1, OpenAPI 3 (JSON/YAML) and requests in the config; generated edge
    probes (missing or invalid fields, missing or wrong credentials, pagination bounds, unknown ids, wrong
    methods); `{{variables}}` captured from each side's own responses (explicit captures and auto-capture).
  - Comparators: status, content type, allow-listed headers, normalised JSON bodies (ids, timestamps, tokens,
    UUIDs, captured values, mask/ignore/sort paths, float tolerance), error shape vs error text, cascades;
    DB logical snapshot diff (sqlite, postgres, mysql or any command; read-only) with retention, duplicate,
    invalid-value and named checks; SMTP and HTTP sinks for outbound email and webhooks; permission matrix
    (anonymous and roles per endpoint). OLD is run again to measure the noise floor; waivers are first-class.
  - Report schema v0: `noiseFloor.total` and `noiseFloor.differing` are optional, result metrics may hold arrays.
  - Exit codes 0 parity, 2 differences (`--fail-on high|medium|low|none`), 1 error.
- Web driver (`src/modes/app/drivers/web`): headless Chrome driven over the DevTools pipe (no WebSocket, no
  dependency), phone-sized viewport with device-pixel-ratio emulation, route navigation and scripted states,
  screenshots, and a flat element tree (role, accessible name, text, frame, colours, font size). Deterministic
  mode freezes the clock, seeds `Math.random`, fixes the time zone and turns animations off.
  `rwa web capture <url|dir> --flow <flow.json>` writes one screenshot and one element tree per state.
- Structural comparator (`src/modes/app/structural`) and `rwa web compare <original-dir> <port-dir>`: matches
  texts and controls by content and reading order, judges position by edge, size, control roles and sampled
  colours, with findings that carry fix hints. Tolerances start at a platform floor; `--noise` runs can only widen
  them. The Android tree comes from a pure `uiautomator` XML adapter. Unit tests include a seeded-defect table and
  an XML fixture. Experimental; measured on one sample only (see docs/web-to-expo.md).
- Pack `react-web-to-expo` (experimental): method, mappings with evidence, and an example port of an MIT web app
  with the capture and seeded-defect scripts; `docs/web-to-expo.md` states what is and is not proven.

## 0.2.0-alpha.2 (2026-12-16)

- Pack manifest schema v0 (`src/core/schema/pack.v0.json`) and `rwa pack check [path|--all] [--strict]`:
  schema, required files, links, voice and heading lint, evidence per mapping, licence rules, and a
  status ladder (experimental, verified, stable) that demotes claims it cannot back up. Static only:
  it never runs anything from a pack.
- `rwa new pack <from>-to-<to> [--mode app|api] [--maintainer <handle>]` and `rwa new profile <framework>`:
  scaffolders that copy `templates/` with TODO markers. A fresh pack passes `rwa pack check` as experimental.
- `rwa pack catalog [--out PACKS.md] [--check]` writes the generated `PACKS.md`; CI checks it is current.
- Experimental packs are no longer shipped in the npm package: `prepack` stages only verified or stable
  packs into `dist/packs`, plus `dist/packs/index.json` (metadata of every pack). The package also
  ships `templates/`.
- `rwa assess [dir] [--json|--md] [--svg <file>]` (also `npx rewrite-anything assess`): a zero-build portability
  card. Detects the source (Expo/React Native, Next.js, React web, Vue, Angular, Svelte, Flutter, Laravel,
  Django, Flask, FastAPI, Rails, Express, NestJS) from manifest files, counts screens/routes/endpoints, lists
  risky native modules with their SwiftUI equivalents, gives a rough effort range per target and the packs
  that start from this source. Effort is only estimated for Expo/React Native and React web; other stacks get
  detection and pattern counts. Nothing is built or run.
- `docs/packs/STYLE.md` and `docs/packs/WRITING-A-PACK.md`; CONTRIBUTING covers packs, profiles, drivers and
  the pack review checklist; issue templates "Request a migration" and "New pack".
- `pack.yaml` of `expo-to-swiftui` moved to schema v0 (`schema_version`, `tested_versions`,
  `examples`, `commands`).

## 0.2.0-alpha.1 (pre-release)

Renamed from native-anything to **rewrite-anything** (commands `rewrite-anything`, `rwa`; `nativeany` still works).

- Repo restructured: `src/core` (config, scoring, run records, report, schema), `src/modes/app`
  (iOS driver, RN/Expo and SwiftUI profiles, comparators). Behaviour unchanged.
- `rewrite-anything.config.json` is accepted next to the legacy `nativeany.config.json`.
- Parity report schema v0 (`src/core/schema/parity-report.v0.json`), `rwa report validate <file>`,
  `rwa report convert <board.json>`; the Streakly example ships a v0 report, validated in CI.
- The agent skill is now the pack `packs/expo-to-swiftui` (pack.yaml, mappings, checklists, snippets).
- npm: `native-anything` 0.1.1 forwards `nativeany` to this package.

## 0.1.0 (unreleased)

First release.

- `rwa doctor`: checks macOS, Node, Xcode, iOS simulator runtime, Maestro, Java, ffmpeg,
  XcodeGen and free disk.
- `rwa inventory`: scans an Expo Router or React Navigation app: routes (groups, dynamic
  and catch-all segments), deep-link schemes, native modules with SwiftUI / iOS equivalents
  (about 80 packages), per-screen difficulty and a suggested port order. JSON + Markdown.
  `--init` writes a starter `nativeany.config.json`.
- `rwa capture`: Release simulator build of the original (`--build`, retries the Expo
  module-scan timeout once), deep link to every route, stable screenshots (rejects black and
  splash frames), status bar fixed at 9:41, element hierarchy, cached per day. The deep-link
  "Open in …?" prompt is pre-approved before boot, with a Maestro fallback.
- `rwa parity`: builds and installs the SwiftUI app, opens the same route with a launch
  argument, diffs it: ink match, content and raw scores, solid diff clusters with suggested
  offsets, element frames from `maestro hierarchy` when pixels pass. pass / candidate / close /
  fail. Every run is kept.
- `rwa seed`: runs the config's seed hook (same fixture in both apps).
- `rwa report`: HTML parity board (original / native / diff per screen, history) and a
  red-to-green `parity.gif`.
- Agent skill `packs/expo-to-swiftui`: method, layout rules with evidence, navigation and
  state mapping, fixtures, thresholds, mapping-file template, Swift snippets (`RNText`,
  `RNTextInput`, `RNSwitch`, `rnRound`, route hook, swiftc build script).
- Example: Streakly (Expo SDK 58) ported to SwiftUI, five screens.
