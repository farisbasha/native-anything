<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/lockup-dark.svg">
    <img src=".github/assets/lockup-light.svg" alt="rewrite-anything" width="420">
  </picture>
</p>

<p align="center"><b>Rewrite any app or backend with any AI agent, then prove it still works the same.</b></p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/hero-board-dark.svg">
    <img src=".github/assets/hero-board-light.svg" alt="Parity board for the Streakly sample: four screens flip from FAIL to PASS as the SwiftUI port converges, 5 of 5 at parity" width="100%">
  </picture>
</p>

> **Pre-release, not announced yet.** `rewrite-anything` is the new name of `native-anything`
> (renamed 15 Dec 2026). What exists today is *app mode* for one direction, React Native / Expo to
> SwiftUI on iOS. Everything else is alpha or experimental, marked in the roadmap below. Interfaces and the report
> format may still change (`0.3.0-alpha.2`).

<p align="center">
  <a href="examples/streakly-swiftui"><img src="docs/badges/parity-ios.svg" alt="parity iOS: 5/5 PASS"></a>
  <a href="examples/streakly-compose"><img src="docs/badges/parity-android.svg" alt="parity android: 5/5 PASS"></a>
  <a href="examples/api-realworld"><img src="docs/badges/api-gin-vs-express.svg" alt="api parity: 42/385"></a>
  <a href="examples/api-express-to-fastify"><img src="docs/badges/api-express-to-fastify.svg" alt="api parity express to fastify: 436/436"></a>
</p>

<p align="center">
  <img src="examples/streakly-swiftui/parity/parity.gif" alt="Parity board: five Streakly screens go from red to green as the SwiftUI port converges on the React Native original" width="100%">
</p>

## Try it in five minutes

```sh
npx rewrite-anything assess ../my-expo-app   # no build: framework, screens, risky modules, rough effort, packs
```

That prints a portability card for a React Native / Expo or React web project (nothing is built or run; estimates are
rough). To see what a finished proof looks like, open the [Streakly board](examples/streakly-swiftui/parity/index.html).
To run the loop on your own app: [Install](#install), then ask your agent to port one screen and run `rwa parity <screen>`
until it prints PASS. Longer walk-through: [docs/agents.md](docs/agents.md) and the [pack](packs/expo-to-swiftui/SKILL.md).

## Proof, by showcase

Every card links to the committed report it is drawn from. Numbers are read from the reports, not typed.

<table>
<tr>
<td width="50%"><a href="examples/streakly-swiftui/parity/index.html"><picture><source media="(prefers-color-scheme: dark)" srcset="brand/posters/packs/pack-expo-to-swiftui-dark.png"><img src="brand/posters/packs/pack-expo-to-swiftui-light.png" alt="React Native to SwiftUI: 5 of 5 screens pass on the Streakly sample"></picture></a><br><sub><b>React Native to SwiftUI.</b> 5 of 5 screens pass, iOS simulator. <a href="examples/streakly-swiftui/parity/parity-report.v0.json">report</a></sub></td>
<td width="50%"><a href="examples/streakly-compose/parity/index.html"><picture><source media="(prefers-color-scheme: dark)" srcset="brand/posters/packs/pack-expo-to-compose-dark.png"><img src="brand/posters/packs/pack-expo-to-compose-light.png" alt="React Native to Jetpack Compose: 0 of 5 screens pass on a real phone"></picture></a><br><sub><b>React Native to Jetpack Compose.</b> 0 of 5 pass on a real phone; published red on purpose. <a href="examples/streakly-compose/parity/parity-report.v0.json">report</a></sub></td>
</tr>
<tr>
<td width="50%"><a href="examples/api-realworld"><picture><source media="(prefers-color-scheme: dark)" srcset="brand/posters/showcase/showcase-api-matrix-dark.png"><img src="brand/posters/showcase/showcase-api-matrix-light.png" alt="Identical backends that are not: Gin against Express and Flask"></picture></a><br><sub><b>Identical backends that are not.</b> Three RealWorld backends, 42 and 18 of 385 requests identical. <a href="examples/api-realworld/results/gin-vs-express/parity-report.v0.json">report</a></sub></td>
<td width="50%"><a href="docs/trust.md"><picture><source media="(prefers-color-scheme: dark)" srcset="brand/posters/showcase/trust-card-dark.png"><img src="brand/posters/showcase/trust-card-light.png" alt="Trust card: planted defects the judge catches"></picture></a><br><sub><b>Trust card.</b> How many planted defects the judge catches, with the misses listed. <a href="docs/trust/selftest.json">result</a></sub></td>
</tr>
</table>

Web to Expo has [its own proof page](docs/web-to-expo.md); the full [pack catalog](PACKS.md) lists every migration and its status.

## The idea

Coding agents can rewrite an app in a new framework or language. The hard part is knowing the
rewrite is right. rewrite-anything is the open **proof layer**: it does not write the port (any
agent does), it measures whether the rewrite behaves like the original and tells the agent what
to fix. A script decides PASS or FAIL, never the model.

Every claim names its boundary, corpus, noise floor, comparator and waivers (see the
[parity report format](src/core/schema/parity-report.v0.json)).

## What works today

- **App mode, iOS: React Native / Expo to SwiftUI.** Open the same route in the original and in
  the SwiftUI app on one simulator and compare them: pixel "ink" match, solid diff clusters with
  the offset that would fix them, element frames from the accessibility tree. Then draw a board.
- **App mode, Android (alpha): React Native / Expo to Jetpack Compose, on a real device over adb.** Same loop and
  thresholds as iOS; measured on one phone with the Streakly sample: 5 of 5 screens pass (ink 98.6 to 99.9%), with
  no per-screen or per-device constants except one measured switch-thumb colour. Layout and text go through two
  helpers that reproduce Yoga's pixel snapping and React Native's text engine
  ([example](examples/streakly-compose), [docs/android.md](docs/android.md)). One device, light mode, first
  viewport; emulators are untested.
- **One Expo app, both natives**: [the SwiftUI and Compose ports side by side](examples/streakly-both-natives/index.html),
  each measured on its own platform against the original running there.
- **A GitHub Action and badges** ([docs/ci.md](docs/ci.md)): `uses: farisbasha/rewrite-anything@main` checks a parity report on every
  pull request, keeps one sticky comment with the worst findings and fix hints, uploads the board and fails the check
  at the level you choose (`fail-on`). `rwa badge <report>` writes the badges above from the committed reports.
  It runs on this repository's own reports in CI.
- **An agent skill pack** ([`packs/expo-to-swiftui`](packs/expo-to-swiftui)) for Claude Code,
  Codex, Cursor and others: the method, layout rules learned from real parity runs, Swift helpers.
- **Web to Expo, structural check (experimental).** `rwa web capture` photographs a React web app at phone
  size in headless Chrome (frozen clock, seeded random) and reads its element tree; `rwa web compare` judges a
  port by what a user sees (texts, controls, order, frames, colours), not by pixels. Measured once: 5 states of
  one sample app, Chrome against an Expo app on one Android phone, 10 of 10 seeded defects caught. Two later apps
  did not pass (links read as buttons, then two failures on a third app run with the comparator unchanged), so it is
  not part of the launch claims. iOS and Mobile Safari are not measured. See [docs/web-to-expo.md](docs/web-to-expo.md).
- **A portability card, no build needed**: `npx rewrite-anything assess [dir]` detects the framework,
  counts screens or routes, lists risky native modules with their SwiftUI equivalents, gives a rough effort
  range per target and the packs that exist. `--json`, `--md` and `--svg card.svg` for sharing. Rough
  estimates, never a promise; effort is only estimated for Expo/React Native and React web.
- **A pack kit** so anyone can add a migration: `rwa new pack <from>-to-<to>`, `rwa pack check`, a style guide
  and a generated catalog (`rwa pack catalog`; see [PACKS.md](PACKS.md)). Start with [docs/packs/WRITING-A-PACK.md](docs/packs/WRITING-A-PACK.md).
- **A report format, v0**: `rwa report validate <file>` checks a parity report against the
  [JSON Schema](src/core/schema/parity-report.v0.json).
- **A CLI**: `rewrite-anything`, short alias `rwa`; the old `nativeany` command still works, and
  `nativeany.config.json` files still load.

The agent writes the SwiftUI. The CLI decides whether it matches. A screen is only done when
`rwa parity` says **PASS**.

## Use it with your agent

Your coding agent writes the port; rewrite-anything runs the checks through an MCP server or the CLI.

```
npx rewrite-anything init --agent claude      # or cursor | codex | copilot | all
```

That writes instructions, the `rwa-loop` skill (port a screen, run parity, read the findings, fix, repeat until
PASS) and the MCP config into your project, without overwriting your files. Tools: `assess`, `inventory`,
`parity_app`, `parity_api`, `report_summary`, `pack_list`, `pack_show`, `waivers_audit`. Claude Code can also install the
plugin from this repo's marketplace.

What is proven: `npm run smoke:mcp` (in CI) runs the real server and calls every tool on fixtures, and Claude Code
was run live against it. Codex, Cursor and Copilot files are written to their documented formats but have **not**
been run end to end. Per-agent snippets, the check table and how to run the checks: [docs/agents.md](docs/agents.md).
`rwa mcp` and `rwa init` ship in the npm package since 0.3.0-alpha.1.

## Trust card

The judge is tested with defects we planted on purpose, on recorded captures of the Streakly proof (no simulator
needed to reproduce it). Numbers below are generated from the committed result; method, misses and limits:
[docs/trust.md](docs/trust.md).

<!-- trust:summary:start -->
**82 of 115 planted defects caught (71.3%)** across 27 defect types (15 types caught on every screen they apply to).

False alarms: 4 of 15 benign probes (`benign-dither`) and 0 of 5 clean pairs.

Earlier real defects of the Streakly port flagged: 6 of 6.

**Noise floor: measured** on macos-26, iOS 26.5, Xcode 26.6, NA CI iPhone 16, light mode (GitHub Actions run 49636851486 (ios-proof.yml, workflow_dispatch on main)): each original state captured 3 times (5 screens), worst run-to-run ink match 100%, largest diff cluster 0 px², worst frame delta 0 pt.

Missed or partly missed: `shift-y-1pt`, `narrower-4pt`, `font-size-115`, `text-colour-red`, `text-colour-subtle`, `opacity-50`, `surface-colour-subtle`, `font-weight-bold`, `text-truncated-visual`, `text-mirrored`, `border-removed`, `stray-element`.
<!-- trust:summary:end -->

[![Trust card](docs/trust/trust-card.svg)](docs/trust.md)

Image-space defects on one app and five screens: a defect type has at most 5 trials. Misses are listed, not hidden,
and a comparator fix found this way (flat surface colour) is already in. Reproduce with `rwa selftest`; audit every
waiver and calibrated offset with `rwa waivers audit`.

## API mode (alpha)

`rwa parity api` replays one corpus (Bruno, Postman, OpenAPI or your own requests, plus generated edge probes)
against your OLD and NEW backends, each from a clean reset, and reports what differs in **responses, database
state, outbound side effects and access** (who may call what), with a fix hint per finding in a report an agent
can loop on. Response diffing alone is not new (Diffy, Keploy, GoReplay); the DB-state diff through a logical
mapping, the side-effect sinks and the agent-loop report are the point. OLD is run twice to measure a noise floor.

Laravel to Express: the `laravel-to-express` pack and a real port, 451 of 455 items passing with no counted finding, mail and webhooks captured, write methods in the access matrix; see [examples/api-laravel-express](examples/api-laravel-express).

Also proven: three MIT RealWorld backends (Gin, Express, Flask) in Docker, two pairs, see
[examples/api-realworld](examples/api-realworld) (it found Gin's soft-deleted rows behind identical `204`s, invalid
users stored by Express and Flask, Flask leaking emails, Express 500s). One pair is **reproduced in this repository's
CI** on a hosted runner: [Express to Fastify](examples/api-express-to-fastify), 436 of 436 items pass (workflow
`API proof (hosted)`, design in [docs/api-proofs.md](docs/api-proofs.md)). Not proven: other stacks, MySQL against a
real server, side-effect capture against a real app (unit-tested only). Details and limits:
[docs/api-mode.md](docs/api-mode.md).

## Upgrade parity (alpha, API)

`rwa upgrade` runs the same service before and after a framework upgrade through API mode (OLD = before, NEW = after) and
puts both versions in the report. Proven on one toy service: Express 4.21.2 to 5.1.0, a bare `npm install express@5`
passes 43 of 74 items (20 high, 27 medium findings: removed `req.param`, `req.body` undefined, `res.send(status, body)`,
parser defaults), the migrated service passes 74 of 74, original against itself 0 of 74 differ
([examples/upgrade-express](examples/upgrade-express), [docs/upgrade.md](docs/upgrade.md)). Not built: app-mode upgrades (Expo SDK, React Native).

## ParityBench (v1, API tasks)

`rwa bench` scores a port of a reference service on a visible suite and a hidden suite generated from a seed at scoring
time, in Docker on Linux, with no model in the scorer. Two task cards (RealWorld Gin to Express and to FastAPI), a
run manifest, a leaderboard JSON and a static page. The table today has two scripted baselines (a server answering 404
to everything scores 2.4; an echo stub 3.3) and one run by the benchmark's author (96.9, the hidden suite found a Gin
quirk the visible corpus misses). **No independent agent has been run yet**, the one seed used so far is public, and
FastAPI has no entries: see [docs/parity-bench.md](docs/parity-bench.md) for how leakage is limited and what is not.

## Roadmap (honest)

| Area | Status |
|---|---|
| App mode, iOS (simulator): RN/Expo to SwiftUI | works today (5 screens of one sample app proven) |
| Parity report format v0 + validator | alpha, in this release |
| Noise floor (capture each original twice) and mutation self-test of the judge | mutation self-test works on recorded Streakly captures (see [docs/trust.md](docs/trust.md)); noise floor measured live on a hosted macOS runner (light mode, see [docs/trust.md](docs/trust.md)) |
| Android driver (device over adb) + Jetpack Compose pack | alpha: one device, one sample app, 5 of 5 screens at parity; emulator and CI not done |
| Web driver (headless Chrome), structural compare, web to Expo | experimental: one sample proven on Android, a third app run with the comparator unchanged did not pass (3 of 5 states); iOS planned |
| API mode (HTTP corpus replay against old and new backend) | alpha: two RealWorld backend pairs proven in Docker; Express to Fastify reproduced in hosted CI (see above) |
| More packs (contributed migrations in one fixed shape, see [PACKS.md](PACKS.md)) | kit works today (scaffolder, checker, catalog); one pack, experimental |
| MCP server, GitHub Action with PR report | in review (open pull requests), not released |

Nothing marked "planned" or "in review" is claimed to work. A direction becomes "supported" only with a published
parity board reproduced in CI.

## Example: Streakly

[Streakly](https://github.com/TanturliMatteo/streakly) is an MIT habit tracker (Expo SDK 58,
React Native 0.88, Expo Router, Reanimated 4). All five screens were ported to SwiftUI with the
skill: [`examples/streakly-swiftui`](examples/streakly-swiftui).

<!-- readme:streakly:start -->
| Screen | Route | First run ink | Final ink | Elements: within 2 pt + text-box rule | Runs | Status |
|---|---|---|---|---|---|---|
| Settings | `/settings` | 89.25% | 98.94% | 9 + 5 of 14 | 5 | PASS |
| New habit | `/new` | 94.79% | 99.83% | 34 + 5 of 39 | 9 | PASS |
| Edit habit | `/edit/h1` | 94.71% | 99.82% | 36 + 5 of 41 | 6 | PASS |
| Today (3 seeded habits) | `/` | 96.43% | 98.93% | 7 + 2 of 9 | 7 | PASS |
| Habit detail (stats, weekly chart, top of calendar) | `/habit/h1` | 99.56% | 99.67% | 33 + 8 of 41 | 5 | PASS |
<!-- readme:streakly:end -->

Source of every number in the table: [parity-report.v0.json](examples/streakly-swiftui/parity/parity-report.v0.json) and [board.json](examples/streakly-swiftui/parity/board.json) (the table is generated from `board.json` by `node scripts/readme-facts.mjs --write`).

Runs include re-checks (the last run of every screen is a fresh recapture of both apps). Text-box
rule: RN reports a stretched text box, SwiftUI the glyph box; same origin (or centre / trailing
edge) and height passes. The habit detail screen passed on its first run: it was ported after the shared header and
theme had been fixed on Settings, and its charts are plain shapes.

Honest limits of this example: light mode only, first viewport only (the habit screen continues
below the fold), still frames only (no animations or gestures compared), reminders and the time
wheels not ported. Two offsets are calibrated rather than derived (listed in
[MAPPING.md](examples/streakly-swiftui/MAPPING.md)). The ink score counts accent fills (buttons,
toggles, chart bars) as ink, like the gate did. With a much stricter definition that also
excludes every colour covering 0.2% of the screen (accents and solid text colours), Settings
and Today drop to 95.7% and Habit detail to 97.2%; New and Edit stay at 99.6%.

## How it works

```
rwa inventory ../my-expo-app --init   # routes, deep links, native modules -> SwiftUI, port order
rwa capture --build                   # Release build of the original, capture every route
# the agent ports one screen to SwiftUI
rwa parity settings                   # build, open the same route, diff, PASS / CLOSE / FAIL
rwa report                            # HTML board + parity.gif
```

`rwa parity` output tells the agent what to fix:

```
FAIL today #4  ink 97.19%  content 99.31%  raw 99.82%  largest cluster 121 px²
  - ink match 97.19% < 98.5%
  cluster 121 px² at [150,87 6x9] pt: native is off by dx=-2.33 dy=0.00 pt (aligning fixes 29%)
PASS today #6  ink 98.93%  content 99.74%  raw 99.93%  largest cluster 57 px²
```

**What PASS means** (defaults; evidence in [docs/GATE-NOTES.md](docs/GATE-NOTES.md)):

1. Ink match of at least 98.5%. Ink pixels are those that are not a flat surface colour (your
   background and card tokens). Status bar and home indicator are masked.
   Raw "% identical pixels" is not used: a white background makes a naive port score 99.3%.
2. No solid diff cluster over 150 px² (a missing or moved element), while 1 px sub-point edge
   slivers are tolerated.
3. Every labelled React Native element exists in the SwiftUI accessibility tree with the same
   label, within 2 pt on x, y and height.

The skill teaches the rules that cost the most iterations, for example: RN text wraps without
SwiftUI's orphan avoidance, RN `lineHeight` lifts the baseline, Yoga snaps to 1/3 pt, RN
`opacity` is group opacity, a `Pressable` exposes one accessibility element with the joined
texts. See [layout-rules.md](packs/expo-to-swiftui/mappings/layout-rules.md).

## Requirements

- macOS with Xcode and an iOS simulator runtime (tested: Xcode 26.4, iOS 26.4, 8 GB M-series Mac)
- [Maestro](https://maestro.mobile.dev) (element hierarchy, and the one-time deep-link prompt)
- Node.js 20 or newer
- ffmpeg (optional, for the GIF)
- The original app must build for the simulator (Expo: `expo prebuild`, `pod install`).

`rwa doctor` checks all of these.

## Install

```sh
npm install -g rewrite-anything     # or run with npx rewrite-anything <command>
rwa doctor
```

Add the skill to your agent:

```sh
# The pack is experimental, so it is not in the npm package: take it from this repository.
git clone --depth 1 https://github.com/farisbasha/rewrite-anything /tmp/rewrite-anything
# Claude Code (project skill)
mkdir -p .claude/skills && cp -R /tmp/rewrite-anything/packs/expo-to-swiftui .claude/skills/
# Codex / Cursor / others: point the agent at packs/expo-to-swiftui/SKILL.md (or AGENTS.md include)
```

Then ask your agent: *"Port the settings screen of ../my-expo-app to SwiftUI with rewrite-anything."*

## Configuration

`rwa inventory --init` writes a starter `nativeany.config.json` (`rewrite-anything.config.json` is also accepted):

```json
{
  "device": "iPhone 16",
  "appearance": "light",
  "original": { "bundleId": "com.example.app", "scheme": "myapp", "project": "../my-expo-app",
                "app": "path/to/Release-iphonesimulator/MyApp.app" },
  "native": { "bundleId": "com.example.app.native", "app": "build/MyAppNative.app",
              "build": "./build.sh", "routeMode": "launch-arg" },
  "seed": "node seed/seed.mjs",
  "flats": ["#FFFFFF", "#F0F0F3"],
  "screens": [{ "name": "settings", "route": "/settings" }, { "name": "item", "route": "/item/1" }]
}
```

- `seed` writes the same fixture into both apps (needed for dynamic routes):
  [fixtures.md](packs/expo-to-swiftui/checklists/fixtures.md).
- `flats` are your surface colour tokens, excluded from the ink score. Do not add text colours.
- `masks` per screen hide content that differs by nature (a clock). Each mask shows on the board.
- `${ENV}` placeholders are expanded, so configs can be shared.

## What it is not

- Not a transpiler. An agent (or you) writes real SwiftUI; the tool verifies it.
- iOS only for now (see the roadmap).
- It compares still frames of the first viewport. Animations, gestures, scrolling content and
  behaviour still need your tests.
- Parity is measured on the simulator, light mode by default. Thresholds come from light,
  system-font screens; image-heavy or dark screens may need their own `flats`.

## Docs

- [Docs site](https://farisbasha.github.io/rewrite-anything/): getting started, concepts, app and API mode, pack gallery, CLI and schema reference, the real proof boards
- [Skill and method](packs/expo-to-swiftui/SKILL.md)
- [Layout rules](packs/expo-to-swiftui/mappings/layout-rules.md),
  [navigation and state](packs/expo-to-swiftui/mappings/navigation-and-state.md),
  [parity loop](packs/expo-to-swiftui/checklists/parity-loop.md),
  [thresholds](packs/expo-to-swiftui/checklists/thresholds.md)
- [Use it with your agent](docs/agents.md): MCP tools, `rwa init`, per-agent setup, the checks
- [Web to Expo: what is proven and how to run it](docs/web-to-expo.md)
- [Next.js to Expo: what is proven and how to run it](docs/nextjs-to-expo.md)
- [Next.js and React web discovery: `rwa routes`, `rwa assess`, how to add a framework](docs/assess-frameworks.md)
- [Contributing](CONTRIBUTING.md), [good first issues](docs/good-first-issues.md),
  [security](SECURITY.md), [changelog](CHANGELOG.md)
- [How the judge is tested](docs/trust.md): catch rate, noise floor, waiver audit, limits
- [ParityBench](docs/parity-bench.md) and [upgrade parity](docs/upgrade.md)

## Legal

MIT, Copyright (c) 2026 Faris Basha. Not affiliated with or endorsed by Meta, Apple or Expo.
React Native is a trademark of Meta Platforms, Inc.; Swift, SwiftUI, Xcode and iOS are
trademarks of Apple Inc.; Expo is a trademark of 650 Industries, Inc. The Streakly example is
derived from MIT-licensed code by Matteo Tanturli ([license](examples/streakly-swiftui/LICENSE-streakly)).
