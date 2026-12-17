<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/mark-animated-dark.svg">
    <img src=".github/assets/mark-animated.svg" alt="" width="120">
  </picture>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/wordmark-dark.svg">
    <img src=".github/assets/wordmark-light.svg" alt="rewrite-anything" width="420">
  </picture>
</p>

<p align="center"><b>Rewrite any application. Prove nothing changed.</b></p>

<p align="center">A migration harness for coding agents: rules for every phase, a state file that says what to do next, and a
deterministic judge that decides when a step is done.</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/hero-board-dark.svg">
    <img src=".github/assets/hero-board-light.svg" alt="The Streakly Expo app and its SwiftUI rewrite side by side: looks the same, 5 of 5 screens match" width="100%">
  </picture>
</p>

> **Pre-release, not announced yet.** App mode (iOS, Android, web), API mode, upgrade checks and RewriteBench are
> alpha. A pack is experimental unless the proof ledger marks it verified. Interfaces and the report format may still change (`0.4.0-alpha.6`).

<p align="center">
  <a href="examples/streakly-swiftui"><img src="docs/badges/match-ios.svg" alt="iOS: 5/5 match ✓"></a>
  <a href="examples/streakly-compose"><img src="docs/badges/match-android.svg" alt="Android: 5/5 match ✓"></a>
  <a href="examples/api-realworld"><img src="docs/badges/api-gin-vs-express.svg" alt="API check: 42/385"></a>
  <a href="examples/api-express-to-fastify"><img src="docs/badges/api-express-to-fastify.svg" alt="API check express to fastify: 436/436"></a>
</p>

## How it works

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/posters/showcase/how-it-works-dark.png">
    <img src="brand/posters/showcase/how-it-works-light.png" alt="How it works: rewrite it, run both side by side, read one answer" width="100%">
  </picture>
</p>

<!-- rwa:how-it-works:start -->
<!-- Generated from docs/how-it-works.md by `rwa agents sync`. Edit that file, not this block. -->

rewrite-anything is a migration harness for coding agents: rules for every phase, a state file that says what to do
next, and a deterministic judge that decides when a step is done. Your agent reads the code and writes the port. `rwa`
picks the next step, checks the shape of what the agent wrote, and judges the result. No model is part of the verdict.

```sh
rwa start          # detect the stack, open the migration in .rewrite-anything/
rwa next           # the one step to do now: what to do, its rules, the file to produce, the check
rwa prove <unit>   # run old and new side by side on fresh captures; only PASS marks the unit done
rwa signoff        # every unit passed and fresh, a full re-run, then the hand-over
```

**Rules.** Ten short kernel rules ([harness/kernel.md](harness/kernel.md)) are always loaded: run `rwa next`, never
edit the original, never loosen the judge, one unit at a time. Everything else (the phase card, the mode card, the
stack playbooks and the pack for your pair) arrives with `rwa next`, only for the step at hand.

**State.** `.rewrite-anything/` holds a hash-chained journal, the plan and the run records. The state is derived from
them, never typed in: a unit is passed because a run record says so. A new session, or another agent, runs `rwa next`
and continues at the right step.

**Judge.** `rwa prove` compares the original and the port with scripts: pixels and element frames for screens; HTTP
responses, database rows, emails and webhooks for backends. The judge config is locked once the rig works, so a
loosened threshold is refused until someone runs `rwa judge relock`, which is recorded in the journal and the
hand-over. Locally, ordinary changes to the judge are refused or recorded; a determined agent on your own machine is
only stopped by the CI run, where the judge comes from the base commit ([how strong each guardrail is](docs/harness.md#how-strong-each-guardrail-is)).

<!-- rwa:how-it-works:end -->

### What `rwa next` prints

A real step, from the scripted walk in this repository's tests (`test/harness/walk.test.ts`, an Express backend
with one planted difference: the port leaks an email field). Rules are trimmed here; the
[full output](docs/rwa-next-sample.txt) lists all of them.

```
rewrite-anything: step 18 of this migration        phase: fix   unit: profile (attempt 3 of 20)

LAST
  2026-12-16 13:35 unit-claimed profile (by walker)
  2026-12-16 13:35 run-recorded profile fail (by walker)
  2026-12-16 13:35 run-recorded profile fail (by walker)

DO NOW
  Fix the first finding in the port, then run: rwa prove profile
    response:profile/get:field-added: GET /api/profiles/u_{{uid}}: new adds field(s) `profile.email` that old does not return (possible data exposure)

READ
  .rewrite-anything/proofs/0003.json
  No pack for this pair: the stack playbooks are your rules.

RULES FOR THIS STEP (kernel K1-K10 always apply)
  fix.01  Fix one cause per run. Several findings with one cause count as one.
      Do: fix the body-parser difference, run `rwa prove <unit>`, read the new list.
      Don't: change five files for five findings and prove once.
      Why: when the next run fails you know which change did it.
  ... 14 more: fix.03, fix.05, fix.06, fix.02, api.fix.01 to .05, express/keep.01 to .05 ...

PRODUCE
  port change  new/src/profiles.ts or the shared paths

HOW IT IS CHECKED
  rwa prove profile  ->  PASS, with the locked judge config, on a fresh reset and capture of both sides

IF YOU CANNOT
  rwa waiver propose --unit profile --finding <id> --reason "..."   (a person decides)
  rwa block profile --reason "..."   (after honest attempts)

PROGRESS  units 1 passed, 1 failing, 0 stale, 0 todo, 0 blocked   waivers 0 approved, 0 pending
```

`rwa next --json` prints the same step as JSON (`rewrite-anything/next@0`); MCP clients get it from the `next_step`
tool. Walk-through of every command: [docs/loop.md](docs/loop.md).

### How strong the gate is

| Tier | What it means |
|---|---|
| Instructed | A rule in the kernel or a phase card. The agent can ignore it. |
| Tamper-evident | `rwa` on your machine refuses, or records the event in the journal and the hand-over: an edited threshold, a skipped proof, a changed original. |
| Attested | The proof runs in CI with the judge and its config from the base commit; the result goes to the proof ledger with an attestation. |

Locally, ordinary changes to the judge are refused or recorded; a determined agent on your own machine is only stopped
by the CI run. The agent cannot argue with the judge in CI, where the port is built from the pull request and the
judge is not ([workflow template](templates/migration/prove.yml), [threat model](docs/threat-model.md)).

Does an agent do better with the harness than without? Not shown so far. The first evaluation (120 runs, short tasks,
one model) showed no effect: 93.6 with the harness, 92.4 without ([report](docs/trust/harness-eval.md)). An
evaluation on long tasks is planned.

## Try it

```sh
npx rewrite-anything assess ../my-app      # no build: framework, screens or routes, risky modules, packs
rwa detect                                 # every app and service in a repo, with the file behind each guess
rwa init --agent claude                    # or codex | cursor | copilot | all: the kernel, the rwa-loop skill, MCP config
rwa start                                  # then tell your agent: "port this with rewrite-anything, follow rwa next"
```

`rwa init` writes the kernel rules into `CLAUDE.md`, `AGENTS.md`, a Cursor rule or the Copilot instructions, plus
the MCP server entry; it never overwrites your files. Only Claude Code has been run live against the server so far;
the per-agent table is in [docs/agents.md](docs/agents.md). To see a finished proof first, open the
[Streakly board](examples/streakly-swiftui/proof/index.html).

## Verified packs

A pack is what your agent learns about one pair of frameworks: mappings, checklists and rules, each with evidence.
A pack is **verified** only when this project's own workflow proved it on a registered reference app and the result
is in the [proof ledger](docs/proof-ledger.md). This table is generated from the ledger
(`node scripts/readme-facts.mjs --packs --write`); CI fails if it lists a pack the ledger does not back.

<!-- readme:packs:start -->
| Pack | Mode | Status | Proven on | Evidence | Notes |
| --- | --- | --- | --- | --- | --- |
| [Angular to React](packs/angular-to-react) | app | verified | 2026-12-16 | [report](packs/angular-to-react/proof/results/proof-report.v0.json), [proof run](https://github.com/farisbasha/rewrite-anything/actions/runs/49912899361) | Web ✓ |
| [Django to Express](packs/django-to-express) | api | verified | 2026-12-16 | [report](packs/django-to-express/proof/proof-report.v0.json), [proof run](https://github.com/farisbasha/rewrite-anything/actions/runs/49856817020) | none |
| [Django to FastAPI](packs/django-to-fastapi) | api | verified | 2026-12-16 | [report](examples/api-django-to-fastapi/results/proof-report.v0.json), [proof run](https://github.com/farisbasha/rewrite-anything/actions/runs/49886609476) | none |
| [React Native / Expo to Jetpack Compose](packs/expo-to-compose) | app | verified | 2026-12-16 | [report](packs/expo-to-compose/proof/proof-report.v0.json), [proof run](https://github.com/farisbasha/rewrite-anything/actions/runs/49827054399) | Android ✓ |
| [React Native / Expo to SwiftUI](packs/expo-to-swiftui) | app | verified | 2026-12-16 | [report](examples/streakly-swiftui/proof/proof-report.v0.json), [proof run](https://github.com/farisbasha/rewrite-anything/actions/runs/49778233481) | hosted macOS simulator, run as the runner user; iOS ✓ |
| [Express to Fastify](packs/express-to-fastify) | api | verified | 2026-12-16 | [report](examples/api-express-to-fastify/results/proof-report.v0.json), [proof run](https://github.com/farisbasha/rewrite-anything/actions/runs/49856817020) | none |
| [Express to Hono](packs/express-to-hono) | api | verified | 2026-12-16 | [report](examples/api-express-to-hono/results/proof-report.v0.json), [proof run](https://github.com/farisbasha/rewrite-anything/actions/runs/49856817020) | none |
| [Express to NestJS](packs/express-to-nestjs) | api | verified | 2026-12-16 | [report](examples/api-express-to-nestjs/results/proof-report.v0.json), [proof run](https://github.com/farisbasha/rewrite-anything/actions/runs/49856817020) | none |
| [Flask to FastAPI](packs/flask-to-fastapi) | api | verified | 2026-12-16 | [report](examples/api-flask-to-fastapi/results/proof-report.v0.json), [proof run](https://github.com/farisbasha/rewrite-anything/actions/runs/49856817020) | none |
| [Laravel to Express](packs/laravel-to-express) | api | verified | 2026-12-16 | [report](packs/laravel-to-express/proof/proof-report.v0.json), [proof run](https://github.com/farisbasha/rewrite-anything/actions/runs/49856817020) | none |
| [Next.js API to Express](packs/nextjs-api-to-express) | api | verified | 2026-12-17 | [report](packs/nextjs-api-to-express/proof/proof-report.v0.json), [proof run](https://github.com/farisbasha/rewrite-anything/actions/runs/49971955424) | none |
| [Next.js API to Fastify](packs/nextjs-api-to-fastify) | api | verified | 2026-12-17 | [report](packs/nextjs-api-to-fastify/proof/proof-report.v0.json), [proof run](https://github.com/farisbasha/rewrite-anything/actions/runs/49971975189) | none |
| [Next.js API to Hono](packs/nextjs-api-to-hono) | api | verified | 2026-12-17 | [report](packs/nextjs-api-to-hono/proof/proof-report.v0.json), [proof run](https://github.com/farisbasha/rewrite-anything/actions/runs/49971964728) | none |
| [Rails to Express](packs/rails-to-express) | api | verified | 2026-12-17 | [report](examples/api-rails-to-express/results/rails-vs-express/proof-report.v0.json), [proof run](https://github.com/farisbasha/rewrite-anything/actions/runs/49965414706) | none |
| [React (Vite) to Next.js](packs/react-vite-to-nextjs) | app | verified | 2026-12-16 | [report](packs/react-vite-to-nextjs/proof/results/proof-report.v0.json), [proof run](https://github.com/farisbasha/rewrite-anything/actions/runs/49910092674) | Web ✓ |
| [Spring Boot to NestJS](packs/spring-to-nestjs) | api | verified | 2026-12-16 | [report](examples/api-spring-to-nestjs/results/proof-report.v0.json), [proof run](https://github.com/farisbasha/rewrite-anything/actions/runs/49856817020) | none |
| [Vue to React](packs/vue-to-react) | app | verified | 2026-12-16 | [report](packs/vue-to-react/proof/results/proof-report.v0.json), [proof run](https://github.com/farisbasha/rewrite-anything/actions/runs/49912878709) | Web ✓ |
<!-- readme:packs:end -->

The npm package ships every pack the proof ledger counts as verified when it is packed (all of the above as of `0.4.0-alpha.6`). Experimental packs (web to Expo, Next.js to Expo and more)
stay in the repository; `rwa pack catalog` lists all of them.

### Pick a migration to build

[`packs/wanted.yaml`](packs/wanted.yaml) lists the migrations we want built, most with no pack yet (AngularJS, jQuery and Backbone front ends,
Spring Boot, Struts, Django, Rails and PHP back ends, WordPress and Drupal sites, Cordova, Xamarin and UIKit applications, and
moves to Rust and Go), each with why it matters, how hard it is, how the judge would prove it (or that it cannot yet)
and, where one is known, a permissively licensed original to prove it on. Browse it on the [wanted migrations page](https://farisbasha.github.io/rewrite-anything/migrations/wanted/)
or with `rwa wanted`; `rwa new pack <id>` starts a pack from its entry. None of them is supported until its row says verified.

## Proof, by showcase

Every card links to the committed report it is drawn from. Numbers are read from the reports, not typed.

<table>
<tr>
<td width="50%"><a href="examples/streakly-swiftui/proof/index.html"><picture><source media="(prefers-color-scheme: dark)" srcset="brand/posters/packs/pack-expo-to-swiftui-dark.png"><img src="brand/posters/packs/pack-expo-to-swiftui-light.png" alt="Expo app and its SwiftUI rewrite side by side: 5 of 5 screens match"></picture></a><br><sub><b>React Native to SwiftUI.</b> 5 of 5 screens pass, iOS simulator. <a href="examples/streakly-swiftui/proof/proof-report.v0.json">report</a></sub></td>
<td width="50%"><a href="examples/streakly-compose/proof/index.html"><picture><source media="(prefers-color-scheme: dark)" srcset="brand/posters/packs/pack-expo-to-compose-dark.png"><img src="brand/posters/packs/pack-expo-to-compose-light.png" alt="Expo app and its Jetpack Compose rewrite on a real Android phone: 5 of 5 screens match"></picture></a><br><sub><b>React Native to Jetpack Compose.</b> 5 of 5 pass on a real phone (Galaxy A22). <a href="examples/streakly-compose/proof/proof-report.v0.json">report</a></sub></td>
</tr>
<tr>
<td width="50%"><a href="examples/api-realworld"><picture><source media="(prefers-color-scheme: dark)" srcset="brand/posters/showcase/backend-finding-dark.png"><img src="brand/posters/showcase/backend-finding-light.png" alt="Same request, different answer: the Gin server says 200 OK, the Express server fails with a 500"></picture></a><br><sub><b>Identical backends that are not.</b> Three RealWorld backends, 42 and 18 of 385 requests identical. <a href="examples/api-realworld/results/gin-vs-express/proof-report.v0.json">report</a></sub></td>
<td width="50%"><a href="docs/trust.md"><picture><source media="(prefers-color-scheme: dark)" srcset="brand/posters/showcase/trust-card-dark.png"><img src="brand/posters/showcase/trust-card-light.png" alt="We test the checker too: real and planted mistakes caught, false alarms counted"></picture></a><br><sub><b>Trust card.</b> How many planted defects the judge catches, with the misses listed. <a href="docs/trust/selftest.json">result</a></sub></td>
</tr>
<tr>
<td width="50%"><a href="examples/streakly-swiftui/MAPPING.md"><picture><source media="(prefers-color-scheme: dark)" srcset="brand/posters/showcase/caught-difference-dark.png"><img src="brand/posters/showcase/caught-difference-light.png" alt="Caught a difference: on the first try a switch sat 3 pt too low; caught and fixed"></picture></a><br><sub><b>Caught a difference.</b> A first-try mistake, the exact spot, fixed on the next run. <a href="examples/streakly-swiftui/MAPPING.md">mapping notes</a></sub></td>
<td width="50%"><a href="examples/api-nextjs-api-to-express"><picture><source media="(prefers-color-scheme: dark)" srcset="brand/posters/showcase/backend-match-dark.png"><img src="brand/posters/showcase/backend-match-light.png" alt="Backend rewritten, nothing changed: Next.js API to Express, 186 of 186 checks match"></picture></a><br><sub><b>Backend rewritten, nothing changed.</b> Next.js API to Express, 186 of 186 checks match. <a href="examples/api-nextjs-api-to-express/results/proof-report.v0.json">report</a></sub></td>
</tr>
</table>

Web to Expo has [its own proof page](docs/web-to-expo.md). Every pack and its status: `rwa pack catalog`, or the [pack gallery](https://farisbasha.github.io/rewrite-anything/packs/) on the docs site.

## What it is not

- Not an agent and not a transpiler. Your agent (or you) writes the port; `rwa` never calls a model outside
  `rwa eval`.
- Not a planner: `rwa next` picks the first unmet step from a phase table held as data. The plan is the agent's,
  approved by a person.
- Not a guarantee beyond the corpus: a proof covers the screens, states and requests it compares, on the devices it
  ran on. Each report names its boundary, noise floor, comparators and waivers; the hand-over says what was not
  covered.

## Modes today

| Mode | What is compared | Status |
|---|---|---|
| App, iOS | React Native / Expo to SwiftUI on the simulator: pixel ink match, diff clusters, element frames | proven on one sample app (5 of 5 screens, [report](examples/streakly-swiftui/proof/proof-report.v0.json)) |
| App, Android | Expo to Jetpack Compose on a real phone over adb | alpha, one device, one sample app ([docs/android.md](docs/android.md)) |
| Web | headless Chrome captures, structural compare | experimental ([docs/web-to-expo.md](docs/web-to-expo.md)) |
| API | one corpus replayed on old and new backends: responses, database rows, emails and webhooks, access | alpha ([docs/api-mode.md](docs/api-mode.md)) |
| Upgrade check | the same service before and after a framework upgrade | alpha ([docs/upgrade.md](docs/upgrade.md)) |
| RewriteBench | scores a port on a visible and a hidden suite | v1, no independent agent run yet ([docs/rewrite-bench.md](docs/rewrite-bench.md)) |

Nothing planned is claimed to work. Details, limits and the roadmap are on the
[docs site](https://farisbasha.github.io/rewrite-anything/roadmap/).

## Trust card

The judge is tested with defects we planted on purpose, on recorded captures of the Streakly proof (no simulator
needed to reproduce it). Numbers below are generated from the committed result; method, misses and limits:
[docs/trust.md](docs/trust.md).

<!-- trust:summary:start -->
**82 of 115 planted defects caught (71.3%)** across 27 defect types (15 types caught on every screen they apply to).

False alarms: 4 of 15 benign probes (`benign-dither`) and 0 of 5 clean pairs.

Earlier real defects of the Streakly port flagged: 6 of 6.

**Noise floor: measured** on macos-26, iOS 26.5, Xcode 26.6, RWA CI iPhone 16, light mode (GitHub Actions run 49715778179 (ios-proof.yml, workflow_dispatch on chore/rename-rewrite-anything)): each original state captured 3 times (5 screens), worst run-to-run ink match 100%, largest diff cluster 0 px², worst frame delta 0 pt.

Missed or partly missed: `shift-y-1pt`, `narrower-4pt`, `font-size-115`, `text-colour-red`, `text-colour-subtle`, `opacity-50`, `surface-colour-subtle`, `font-weight-bold`, `text-truncated-visual`, `text-mirrored`, `border-removed`, `stray-element`.
<!-- trust:summary:end -->

[![Trust card](docs/trust/trust-card.svg)](docs/trust.md)

Image-space defects on one app and five screens: a defect type has at most 5 trials. Misses are listed, not hidden,
and a comparator fix found this way (flat surface colour) is already in. Reproduce with `rwa selftest`; audit every
waiver and calibrated offset with `rwa waivers audit`.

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

Source of every number in the table: [proof-report.v0.json](examples/streakly-swiftui/proof/proof-report.v0.json) and [board.json](examples/streakly-swiftui/proof/board.json) (the table is generated from `board.json` by `node scripts/readme-facts.mjs --write`).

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

## Requirements

- Node.js 20 or newer. `rwa doctor` checks the rest for the mode you use.
- App mode, iOS: macOS with Xcode, an iOS simulator runtime and [Maestro](https://maestro.mobile.dev); the original
  must build for the simulator.
- App mode, Android: `adb` and a device. API mode: whatever starts and resets your two backends (Docker is common).

## Install

```sh
npm install -g rewrite-anything     # or run with npx rewrite-anything <command>
rwa doctor
```

Claude Code can also install the plugin (the rwa-loop skill, one skill per pack and the MCP server):
`/plugin marketplace add farisbasha/rewrite-anything`.

## Configuration

`rwa inventory --init` writes a starter `rewrite-anything.config.json`:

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

## Docs

- [Docs site](https://farisbasha.github.io/rewrite-anything/): getting started, the harness, app and API mode, packs, CLI and schema reference, the real proof boards
- [The migration harness](docs/harness.md): phases, gates, rule layers, tiers; [the loop](docs/loop.md): every command
- [Use it with your agent](docs/agents.md): `rwa init`, MCP tools, per-agent setup, the checks
- [How the judge is tested](docs/trust.md), [threat model](docs/threat-model.md), [proof ledger](docs/proof-ledger.md)
- [Write a pack](docs/packs/WRITING-A-PACK.md), [contributing](CONTRIBUTING.md), [good first issues](docs/good-first-issues.md),
  [security](SECURITY.md), [changelog](CHANGELOG.md)
- For agents: [llms.txt](llms.txt) and [llms-full.txt](llms-full.txt)

## Legal

MIT, Copyright (c) 2026 Faris Basha. Not affiliated with or endorsed by Meta, Apple or Expo.
React Native is a trademark of Meta Platforms, Inc.; Swift, SwiftUI, Xcode and iOS are
trademarks of Apple Inc.; Expo is a trademark of 650 Industries, Inc. The Streakly example is
derived from MIT-licensed code by Matteo Tanturli ([license](examples/streakly-swiftui/LICENSE-streakly)).
