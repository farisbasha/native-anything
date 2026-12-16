# Changelog

## Unreleased

## 0.3.0-alpha.2 (2026-12-16)

### Breaking

- A pack's status is computed from a proof ledger (the `proofs` branch, written only by the `Proof ledger (publish)` workflow, every report attested with GitHub artifact attestations), never from `status`, `proof.reproduced_in_ci` or `proof.ci_run` in `pack.yaml` (now ignored with a warning; the three verified API packs are migrated). New `rwa ledger pull|list|show|verify`, `rwa pack check|catalog --ledger <dir>`; without a ledger every pack counts as experimental. See docs/proof-ledger.md.

### Added

- `rwa a11y` compares the accessibility trees of original and port (labels, roles, hints, states, tree order, 44 pt / 48 dp hit targets, text contrast) and prints findings with fix hints; `rwa conformance` measures any comparator's catch and false-alarm rate on recorded inputs (committed in `docs/trust/`, re-checked by `rwa selftest`); `rwa new comparator <id>` scaffolds a new one; the parity report gets an optional `a11y` block.
- API mode: `laravel-to-express` pack (experimental) with a Laravel to Express port, parity report and planted-defect checks (`examples/api-laravel-express`); config `headers` (default request headers); `matrix.isolatedWrites` (write endpoints tried per role after a fresh reset); odd timestamp shapes stay visible in diffs.
- `rwa matrix`: run the same screens under appearance x text size (x1, x1.3, x2 / Dynamic Type) x language (en and a right-to-left one) variants on an iOS simulator or Android device, one parity pass per variant with its own references, and group the report by variant (optional `variants` block). Config `matrix` (default: base plus one axis at a time), `rwa matrix plan` prints the exact device commands, `matrix` input on the iOS proof workflow, `docs/appearance-matrix.md`.
- `rwa assess` reads Vue, Angular and Svelte projects: routes (vue-router, Nuxt pages, Angular routes, SvelteKit pages), router mode, component counts, state, UI and form libraries with their React equivalents, a rough effort estimate and a Vue/Angular to React rewrite path that names the pack (or says there is none) and the check command. Nuxt, SvelteKit and `angular.json` projects are detected.
- `rwa flows`: run the same Maestro flow (tap, type, scroll, navigate) on the original and the port, capture the screen and element tree at every `takeScreenshot` checkpoint, and compare each checkpoint like a screen. The report gets an optional `flows` block with a flow parity number; a step that fails on the port is a finding, one that fails on the original marks the flow invalid. Example Streakly flows, `docs/flows.md`, and a `flows` input on the iOS proof workflow.
- GitHub Action (`action.yml`, sticky PR comment, board artifact, `fail-on`), `rwa ci check`, `rwa badge`
    with committed badges, tier 2 proof re-validation, monthly version CI, and a reusable hosted-macOS iOS proof
    workflow. First hosted result: 4 of 5 Streakly screens reproduce (Today is close by 1 px²). See `docs/ci.md`.
- `rwa pack ready <pack>` lists everything a pack pull request still needs (checker, stale generated files, the proof folder contract, report, changelog fragment) with the command that fixes each item, and `rwa pack check` now says when `rwa agents sync` is due. `rwa new proof <pack-id>` copies the gold API proof folder to `examples/api-<id>/` and rewrites container prefix, network, image, config name and picks two free host ports. The API pack scaffold now says "an Express", lists the `parity api` command, has no marker in a comment and a `status` in `poster.json`. The Express proof rigs no longer need bash 4.
- **Streakly noise floor measured live** on a hosted macOS runner (iOS 26.5, light): every original state is identical across 3 captures (ink 100%). `rwa selftest` reads `trust/noise-floor-hosted.json` and the trust docs and card show the measured numbers with the runtime. The same run reproduced 4 of 5 committed verdicts: Today is `close` (cluster 151 px² vs the 150 px² limit), documented in docs/trust.md.
- Next.js backend to Express and Hono (experimental): `examples/nextjs-realworld-express` and `examples/nextjs-realworld-hono` extract the backend of a Next.js 14 app (route handlers, NextAuth credentials login, Prisma) and are checked with `rwa parity api` against the running original (Docker rig, seeded-defect script, committed reports). New packs `nextjs-api-to-express` and `nextjs-api-to-hono`, guide `docs/nextjs-to-express.md`.
- New experimental pack `express-to-hono` with a RealWorld proof (436 of 436 items pass on a Docker host); not yet reproduced in hosted CI.
- `rwa ci evidence` and the `PR evidence` workflow: one sticky pull request comment listing the packs a PR changes with their computed status before and after, waivers added or removed, thresholds loosened, committed verdicts that flipped, and the judge self-test table for judge changes. It reads the PR tree as data and never runs it.
- Scheduled proofs: a weekly `repro` re-proof (one automatic retry, then the pack is demoted and one issue mentions its maintainers) and a monthly `fresh` run on the newest versions (flags the pack `stale`); `unmaintained` after 60 quiet days, `archived` after 180. `rwa pack catalog` shows a version matrix with proof dates, waiver count and per-item pass rate. See docs/proof-freshness.md.
- Outside contributors can get a hosted API proof: a maintainer adds the label `run-proof` to the pull request and the new "Proof request" workflow runs the hosted proof for every `examples/api-*/` folder it touches (the port from the pull request, the config and rig from the base commit when the folder already exists), then comments the result. It never writes the proof ledger.
- **Streakly dark config** (`examples/streakly-swiftui/rewrite-anything.dark.config.json`, file renamed later) for the hosted iOS proof in dark mode, and `MAESTRO_DISABLE_UPDATE_CHECK=true` for every Maestro call so its update banner cannot hide a real error.
- Two experimental web-to-web packs. `vue-to-react` is proven on one sample: the RealWorld Conduit app (Vue 3, vue-router, Pinia, 11 states) ported to React and measured at phone and desktop size in the same headless Chrome (see `packs/vue-to-react/proof`). `angular-to-react` has well-evidenced mappings and no proof yet; `packs/angular-to-react/proof/README.md` lists what a contributor needs to verify it.
- `rwa web compare --pixel` checks a web pair in replica mode: both sides were captured by the same browser, so each state's screenshot is compared pixel by pixel with the same verdict rule as the native replica mode (ink match, largest diff cluster, flat-surface colour), with diff images (`--diff-dir`) and a `rwa.web-pixel-report.v0` file (`--out`). New device profile `desktop-1280` for `rwa web capture`, a per-state `start` path in flow files, and hash-only `goto` (`/#/login` after `/#/`) no longer waits for a load event that never comes.

### Fixed

- The hosted API proof workflow no longer fails after the judge ran (the port tree and commit now travel in the matrix instead of an indexed JSON lookup), and its summary no longer prints a pass line for a threshold that is not the gate.
- `rwa --version` and the help header now read the version from package.json (0.3.0-alpha.1 still printed 0.2.0-alpha.1), and the help tagline lists the current modes.
- The proof ledger publish workflow now also handles a run that uploaded a single artifact (one proof), not only several.
- `rwa selftest --compare` ignores the `toolVersion` field, so a release version bump alone no longer marks the committed self-test result stale.
- Web driver: Chrome start is tried twice, the first DevTools connect waits 60 s on CI, and a failed start prints the tail of Chrome's stderr (the "CDP Target.getTargets timed out" flake on hosted runners).

### Changed

- CI: the hosted iOS proof cancels superseded pull request runs and only runs on pull requests that change Swift sources, the proof config, pack snippets or the iOS driver, so hosted macOS capacity goes to real proof runs.
- CI: the informational macOS inventory job now runs on pushes to main only, leaving hosted macOS capacity for the iOS proof workflows.

### Docs

- docs/proof-requirements.md lists what each mode needs to reach verified (API done, Android waits for the hosted emulator workflow, iOS reproduces 4 of 5 screens on a hosted runner, web needs the report format folded); iOS ledger entries can carry the shared-user label, shown in the catalog.
- Contributing: a five-minute "your first pull request" path, `docs/good-first-issues.md` now links the live label queries instead of listing tasks, and `docs/i18n/README.md` has the translation rules.
- Web to Expo, second sample (`packs/react-web-to-expo/examples/notes-expo`, proof section "Second sample"): a Vite, React 19,
  react-router and react-bootstrap notes app (MIT, pinned commit) ported with Expo Router, seven states captured on a Galaxy A22 5G
  with the comparator unchanged. Honest result: 0 of 7 states pass, only `role` findings remain (the Android tree has no link
  role); geometry, size, colour and noise held. Seeded defects: 10 of 10 caught.
  New pack mapping `mappings/routing.md` (react-router to Expo Router).

### Internal

- Docs site: css-what pinned to 8.1.0 or newer (Dependabot alerts).
- Version CI: Compose smoke test split into a pinned leg (our break to fix) and an informational newest leg (newest Compose needs AGP 9).
- Reusable `web-proof.yml` workflow (dispatch and `workflow_call`): builds both apps of a web pair with a pair's `gate.sh` on a hosted Ubuntu runner with the Chrome on the image, runs the structural and the pixel compare, writes a summary table (`scripts/web-proof-summary.mjs`) and uploads the captures as an artifact.

## 0.3.0-alpha.1 (2026-12-16)

- API mode: `cookie.<name>` captures (a `Set-Cookie` value into a variable, for session-cookie logins such as NextAuth),
  `Set-Cookie` and form-encoded `password`/`token` fields redacted in evidence.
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
- **Agent packaging.** `rwa init --agent claude|cursor|codex|copilot|all [--pack <id>]` writes instructions, the
  `rwa-loop` skill and the MCP config into your project: marked sections in `AGENTS.md` / `CLAUDE.md` /
  `.github/copilot-instructions.md`, merged `.mcp.json` / `.cursor/mcp.json` / `.vscode/mcp.json`, Cursor rules
  (`.cursor/rules/*.mdc`), Claude skills (one per pack with `--pack`). Idempotent; never overwrites a file of yours
  (`--dry-run`, `--force`, `--cli <path>`). Claude Code plugin + marketplace in the repo
  (`plugins/rewrite-anything`, `.claude-plugin/marketplace.json`; skill per pack, generated by `rwa agents sync`,
  checked in CI) and `llms-full.txt`. `docs/agents.md`: per-agent snippets and how "works with agents" is checked
  (`npm run smoke:mcp` in CI; `scripts/live-agent-check.mjs`, live only for Claude Code so far).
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
- **ParityBench v1 (API tasks)**: `rwa bench list|show|kit|run|commit|leaderboard`. Task cards (`bench/tasks/`, schema
  `bench-task@0`): RealWorld Gin to Express and to FastAPI, source pinned, budget, submission contract (a Dockerfile on
  port 3000). `rwa bench run` builds the reference and the submission in Docker and scores a visible suite (the public
  Bruno collection plus probes, 301 requests) and a hidden suite generated from a seed at scoring time (6 scenarios,
  about 305 requests, aggregate numbers only in the result). A request keeps its credit only if nothing differs; a
  wrong status or a cascade costs all of it; other differences cost by severity. Seed commitments
  (`rwa bench commit`), run manifest (agent, model, usage, budget status, trust level), `bench/site/leaderboard.json`,
  a static page and a dependency-free `<parity-bench-table>` element. Committed entries: two scripted baselines (noop 2.4,
  echo stub 3.3) and one run by the author (96.9, visible 100, hidden 94.8, public seed). No independent agent run
  yet. Docs: `docs/parity-bench.md`. Found while building it: excluding cascaded findings made a 404-everything server
  score 74, so cascades now cost the whole request.
- **`rwa upgrade`** (alpha, API mode): the same service before and after a framework upgrade, reports carry
  `direction.from/to.version`. Real example `examples/upgrade-express`: Express 4.21.2 to 5.1.0 bare bump 43 of 74 items
  pass (20 high, 27 medium), migrated 74 of 74, noise 0 of 74. App-mode upgrades are not implemented
  (the command says so). Docs: `docs/upgrade.md`.

### Added

- **API proofs on hosted runners** (`.github/workflows/api-proof.yml`, `scripts/api-proof/`, `docs/api-proofs.md`): any
  `examples/*/proof.json` is reproduced on a GitHub-hosted ubuntu runner with Docker. The port is built in an
  unprivileged job (no token) from `port_ref`; the judge job checks out `judge_ref` only, builds the original from its
  pinned commit, loads the port image and runs `rwa parity api`; the board, report, exchanges and both sides' logs are
  uploaded as an artifact. A new proof folder needs no workflow edit; `scripts/api-proof/check.mjs` (tier 1) checks its
  shape. This is how an API pack reaches `verified`: a green run named in `proof.ci_run`.
- `rwa assess` understands Next.js and React web apps: route list, pages / API operations / server actions, backend vs front end split, rewrite paths with honest pack status (none proven yet) and separate effort estimates for an API server and for Expo. Routes of react-router apps are now read from the router, not counted by pattern.
- `expo-to-compose` pack: three Kotlin helpers close the pixel-grid gap: `RNView` (Yoga's float layout and pixel snapping), `RNText` (React Native's `StaticLayout` text path with its paint flags) and `RNTextInput` (platform `EditText`). The Streakly Compose port uses them (no density or padding nudges) and passes 5 of 5 screens on a Samsung Galaxy A22 5G, ink 98.64 to 99.95% (was 84.96 to 97.57%, none passing). One device, light mode, first viewport; the pack stays experimental. Rules and evidence: `packs/expo-to-compose/mappings/layout-rules.md`.
- **`express-to-fastify` pack (verified)** and its example `examples/api-express-to-fastify`: the RealWorld backend as
  Express 5 + Sequelize + Postgres and as a Fastify 5 port. 436 of 436 items pass in a hosted CI run (noise floor 0 of
  419; one visible waiver for 22 requests the original itself cannot serve). The first run scored 357 of 385 with 6 low
  findings and one cause (Fastify's built-in text/plain parser).
- **`flask-to-fastapi` pack (verified)** and its example `examples/api-flask-to-fastapi`: the RealWorld backend as Flask 2.0 +
  SQLAlchemy 1.3 + SQLite and as a FastAPI port that reproduces the original's error pages and quirks. 541 of 541 items
  pass in a hosted CI run (noise floor 0 of 518; one visible waiver for a collection step the original itself cannot serve).
- `rwa routes` and a framework adapter interface (`src/core/frameworks/`): static route discovery with file:line evidence and deterministic JSON for Next.js (App Router and Pages Router: pages, route groups, dynamic and catch-all segments, `[locale]`, per-verb route handlers, `pages/api` verbs, server actions, middleware, edge runtime, server vs client components, Prisma/Drizzle/Supabase, Auth.js, caching, env, uploads) and React web (react-router object and JSX routes, wouter, TanStack file routes, heavy packages). `rwa routes --openapi` and `--requests` turn discovered API routes into an OpenAPI skeleton or an API-mode corpus entry. Guide and the "add an adapter" checklist: `docs/assess-frameworks.md`.
- **`spring-to-nestjs` pack** and its example `examples/api-spring-to-nestjs`: the RealWorld backend as Spring Boot 2.6
  (MyBatis, SQLite) and as a NestJS 11 port, proven by the hosted API proof workflow. The REST API is in the boundary; the
  original's GraphQL endpoint is not.

### Fixed

- `rwa docs check` reads only git-tracked Markdown files, so local ignored notes no longer fail it.

### Changed

- New logo (interlocked frames), a generated brand kit and posters under `brand/` (numbers read from the committed reports), a technology allow-list with TRADEMARKS.md (text by default, logos only where the owner allows), and a README hero that animates the parity board.
- `rwa poster <pack>` now runs the brand renderer (`brand/poster.mjs`, SVG or PNG) so there is one poster pipeline; the old `scripts/posters` is gone. Needs a checkout and `npm ci` in `brand/`. More technology logos are shown where the owner guidelines allow (Django, Rails, Vue, Kotlin, Laravel, TypeScript, Hono, NestJS, FastAPI); the rest stay text.

### Docs

- Docs site (Astro Starlight, deployed to GitHub Pages): getting started, concepts, app and API mode, trust, a pack gallery generated from `packs/*/pack.yaml` and each proof, CLI and schema reference generated from the code, and the real parity boards embedded. `rwa docs check` skips `site/`.
- README: five-minute quickstart and showcase cards that link the committed reports.

### Internal

- Pin the actions of the API proof workflow to commit SHAs.
- CI: aggregate `ci-ok` check (the only required one), every action pinned by commit hash (Dependabot keeps them current).
- `src/cli.ts` is now a small dispatcher over a command table (`src/commands/index.ts`), with help in `src/cli-help.ts` and flags in `src/cli-options.ts`. A new command is a new file plus one line in the table.
- Changelog fragments in `changes/` (assembled by `scripts/changelog.mjs` at release) and recursive test discovery (`scripts/test.mjs`), so pull requests stop conflicting on CHANGELOG.md and package.json.
- Core no longer imports from modes: shared result types moved to `src/core/types.ts`, the Expo scanner is injected into `assess`, `npm run lint` enforces the boundary, and `package.json` `exports` limits deep imports to `package.json` and `schema/*`.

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

Renamed to **rewrite-anything** (commands `rewrite-anything`, `rwa`; the previous command name still worked).

- Repo restructured: `src/core` (config, scoring, run records, report, schema), `src/modes/app`
  (iOS driver, RN/Expo and SwiftUI profiles, comparators). Behaviour unchanged.
- `rewrite-anything.config.json` is accepted next to the config file name used before the rename.
- Parity report schema v0 (`src/core/schema/parity-report.v0.json`), `rwa report validate <file>`,
  `rwa report convert <board.json>`; the Streakly example ships a v0 report, validated in CI.
- The agent skill is now the pack `packs/expo-to-swiftui` (pack.yaml, mappings, checklists, snippets).
- npm: the package under its previous name (0.1.1) forwards the previous command to this package.

## 0.1.0 (unreleased)

First release.

- `rwa doctor`: checks macOS, Node, Xcode, iOS simulator runtime, Maestro, Java, ffmpeg,
  XcodeGen and free disk.
- `rwa inventory`: scans an Expo Router or React Navigation app: routes (groups, dynamic
  and catch-all segments), deep-link schemes, native modules with SwiftUI / iOS equivalents
  (about 80 packages), per-screen difficulty and a suggested port order. JSON + Markdown.
  `--init` writes a starter config file.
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
