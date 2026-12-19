# Stack detection (`rwa detect`)

Point `rwa detect` at any folder and it tells you, for every project inside it, the language, framework and version,
what kind of project it is (mobile app, web app, backend, library, or a shared package of a monorepo), how to build,
run and test it, its ports, database and ORM, auth style and package manager, and **why** it thinks so: every guess
comes with the file that proves it and a confidence between 0 and 1.

```
rwa detect                 # the current folder
rwa detect path/to/repo --json
```

```
shop: 3 projects (pnpm, turbo)

apps/mobile  Expo (React Native) 52.0.0  mobile-app, TypeScript, 94% sure
    build: npx expo prebuild  |  run: pnpm start
    routes: rwa inventory apps/mobile (app)
apps/web  Next.js 15.0.3  web-app, TypeScript, 89% sure
    ...
```

It **only reads files**. It never runs the project, never installs anything, never uses the network, never follows a
symbolic link out of the folder, and never reads `.env` (only `.env.example`, and only a driver name from it, never a
value). Commands such as `run` and `test` are guesses from the manifests: check them before you rely on them.
`rwa detect` exits 1 when nothing is recognised.

## What it covers

| Language | Detectors (id) |
|---|---|
| JavaScript / TypeScript | `expo`, `react-native`, `nextjs`, `nuxt`, `vue`, `angular`, `sveltekit`, `svelte`, `react-web` (Vite, CRA, webpack), `express`, `fastify`, `hono`, `nestjs`, `koa`, fallback `node` |
| Python | `django`, `flask`, `fastapi`, fallback `python` |
| PHP | `laravel`, `symfony`, fallback `php` |
| Ruby | `rails` |
| Java / Kotlin | `spring-boot` (Maven or Gradle), `android-views`, `jetpack-compose` |
| Swift | `swiftui`, `uikit` (Xcode, XcodeGen, Tuist or a plain `Info.plist`), fallback `swift-package` |
| Dart | `flutter` |
| Go | `gin`, `echo`, `fiber`, fallback `go` |
| C# | `aspnet-core` |
| Rust | `axum`, `actix-web`, fallback `rust` |

**Monorepos.** npm / yarn / bun workspaces, pnpm workspaces, Lerna, Turborepo, Nx, Rush, `go.work`, Cargo workspaces
and docker-compose services are read; every app and service is listed with its folder. The workspace root's own
`package.json` is glue, not a project; a shared package of a workspace has kind `monorepo-part`. A database image in a
compose file (Postgres, MySQL/MariaDB, MongoDB, Redis, SQL Server) is given to the backend built from the same folder,
or to the only backend.

**How a folder is resolved.** Every detector whose manifest exists runs on the folder. A generic fallback (`node`,
`python`, `go`...) loses to any framework. A detector loses to one that supersedes it (Next.js supersedes React,
Nuxt supersedes Vue, NestJS supersedes Express, Laravel and Rails supersede a Vue or React `package.json` in the same
folder). One stack per kind is kept per folder, so an Express server and a React client in the same `package.json`
are both listed, while the losers show up in `also`. A package that only peer- or dev-depends on a framework and has no
app entry (a React Native module, an Expo module, a React component kit) is a `library`, not an app. Sub-folders a
stack owns (the `android/` and `ios/` of an Expo or Flutter app, the modules of a Gradle build) are not searched again;
neither are `test`, `tests`, `fixtures`, `examples`, `docs` and `lib` folders unless a workspace or compose file points
into them.

**One detection brain.** `rwa assess`, `rwa routes`, `rwa inventory` and their MCP tools choose their project through
these same detectors, so they always agree with `rwa detect` (a test checks every fixture below). `rwa routes` reads
the stack found in the folder itself and, in a monorepo, names the folder that has a readable app; `rwa inventory`
takes the React Native / Expo app of the folder or the first one below it, and refuses anything else with what it
found instead.

## The plan: what you can do with it

After the stacks, `rwa detect` prints a plan (and `--json` adds it under `plan`): for every app or service, the rewrite
targets, the pack that covers each pair with its status from the proof ledger (`experimental` until a proof is
recorded), the proof mode, and the exact commands to run next. `--to <target>` picks the target.

| Source | Mode | What proves the port |
|---|---|---|
| React Native / Expo, native iOS or Android, Flutter | `app` | `rwa prove <screen>` on a simulator or phone |
| Web app (React, Next.js, Vue, Angular, Svelte, Nuxt) to a web app or to Expo | `web` | `rwa web capture` + `rwa web compare` |
| Backend (any detected framework, Next.js API routes) | `api` | `rwa prove api` (OLD and NEW side by side) |

Libraries and shared workspace packages get no target: rewrite the app or service that uses them. Targets without a
pack are listed too (the proof runs; the method is yours).

## Detection is a hint; the agent's discovery is the answer

`rwa detect` is fast and only reads manifests, so it cannot know everything: how the original really starts, how its data
is reset, how sign-in works, every route with a sample id. Your agent finds those by reading the repository with the
stack playbooks (`stacks/<id>/DISCOVER.md`) and writes them to `.rewrite-anything/discovery.json`
(schema [`discovery.v0.json`](../src/core/schema/discovery.v0.json), `rewrite-anything/discovery@0`). It starts from
`rwa detect --json` and marks each stack `confirmed`, `corrected` or `added`.

Every claim carries `evidence`: a file and a short quote from it. `rwa validate .rewrite-anything/discovery.json`
runs the checks on their own ([validate.md](validate.md)); `rwa init --auto --from-discovery
.rewrite-anything/discovery.json` runs them first and refuses on any error. It checks the schema and then, without
running anything:

| Code | What it catches |
|---|---|
| `quote-not-found` | the quote is not in the file (an invented fact) |
| `quote-wrong-line` | the quote is in the file, but not on the `line` given (error); `quote-no-line` is a warning that asks for `"line"` and names it |
| `file-not-found`, `path-escapes` | a cited file or folder that does not exist, an absolute path, or one outside the project |
| `secret-value` | anything that looks like a credential (tokens, keys, `user:pass@` URLs): use `{{variables}}` and variable names |
| `param-syntax`, `param-no-sample` | a route written as `:id` or `[id]` instead of `{id}`, a path parameter with no sample value |
| `var-undefined` | a `{{name}}` in a body or the login that is not in the stack's `vars` |
| `duplicate-route`, `duplicate-stack` | the same `METHOD /path` or folder listed twice |
| `no-run`, `no-reset`, `no-routes` | warnings: a backend that cannot be started, reset, or has no routes listed |

Each issue has a JSON pointer and a fix line, so the agent can correct the file and run the check again.

`rwa init --auto --from-discovery .rewrite-anything/discovery.json` then writes the config from the agent's answer
instead of the guesses: the confirmed run and reset (or seed) commands, the readiness path, and a **real request
corpus** made from `surface.routes`: the sign-in request first (its credential captured as `{{token}}`), reads before
writes and deletes last, every path parameter as a `{{variable}}` whose sample goes to `chain.vars`, and a bearer
header on routes marked `auth`. An invalid discovery is refused with the same issues.

### How well an agent discovers (eval)

`evals/discover/` measures the agent + playbook flow on 15 pinned public repositories (Express, Flask, Gin, Spring
Boot, Laravel, FastAPI, NestJS, ASP.NET Core, Vue, Next.js, Expo, React, Django Ninja, Fastify, Hono) against truth
labelled by hand, scored by scripts only. How to re-run it: [evals/discover/README.md](../evals/discover/README.md).

Result ([docs/trust/discover-eval.md](trust/discover-eval.md), 5 runs per repository and arm, Claude Code 2.1.348,
Sonnet): with the stack playbooks 96.6, without 96.0. The difference changes sign between rounds, so this set shows
no net effect of the playbooks. Both arms find every stack and nearly every route. Per repository the arms differ in
both directions and the differences cancel: the playbooks score lower on next-real-world and habit-tracker-vite,
higher on fastify-demo, streakly-expo and nestjs-realworld. In each arm 57 of 75 discovery files passed validation.
A run is `rwa eval run discover` ([docs/evals.md](evals.md)).

## Zero setup: `rwa init --auto`

```
rwa init --auto                         # the first app or service found, its first target
rwa init --auto apps/api --to fastify   # a folder of a monorepo, a chosen target
```

writes `rewrite-anything.config.json` for the detected stack, plus the agent files, and prints every guess with its
confidence and source, then a short to-do list of what it could not know:

- **api**: OLD side with `start` (the detected run command, started in the background, log and pid in
  `.rewrite-anything/`), `stop`, `reset` (the framework's migrate-fresh-and-seed command, or a seeder it found), the
  port, a readiness path; NEW side on the next port; the corpus from an OpenAPI file in the project or, for Next.js,
  from the API routes `rwa routes` reads (else one smoke request); and, when the engine and tables can be read
  (Prisma, migrations, Rails schema, Django/SQLAlchemy/JPA/TypeORM/EF models, SQL files), a database mapping
  skeleton whose connections are **environment variable names only** (`RWA_OLD_DATABASE_URL`...). The file loads
  with `rwa prove api --plan` as written.
- **app** (React Native / Expo sources): the starter config of `rwa inventory --init`, screens from the router.
- **web**: `rewrite-anything.flow.json`, one state per static route `rwa routes` finds (home only for frameworks it
  cannot read yet).
- **agents**: the files of the agents already in the project (`CLAUDE.md`/`.claude`, `.cursor`, `AGENTS.md`,
  `.github/copilot-instructions.md`); when there are none, `AGENTS.md`, which most agents read. `--agent` overrides.
  The matched pack is copied in when this install has it.

**The reset command erases data.** `old.reset` (migrate fresh and seed, flush, schema drop) runs against the database
the original's own settings point at, on every proof run: point those settings at a disposable copy first. The
command never carries a production override flag, and `init --auto` prints this warning.

In a monorepo, one config holds one part per mode: `rwa init --auto apps/api` then `rwa init --auto apps/mobile`
gives an `api` section and an app section side by side; a second backend in the same file is refused (use `--dir`).

It is idempotent and never overwrites your edits: the config carries a hash of its own content under `_generated`;
a later run refreshes the file only while the hash still matches, and keeps it as soon as you change anything
(`--force` replaces it). `--dry-run` shows what would be written; `--json` prints the guesses and actions. It runs
nothing: the start command is only written, never started, until you run a proof.

## The report (`--json`)

Schema: [`src/core/schema/detect.v0.json`](../src/core/schema/detect.v0.json) (`rewrite-anything/detect@0`). Within v0
fields are only added. Each stack has `detector`, `dir` (relative to the scanned folder, `.` for itself), `language`,
`framework`, `frameworkId` (the id packs use in `from.framework`), `version`, `kind`, `platforms`, `entrypoints`,
`routes` (`source`: `rwa-routes`, `rwa-inventory`, `openapi`, `files` or `none`, with the files and the rwa command that
lists them), `commands` (`install`, `build`, `run`, `test`, `reset`; run them from the stack's folder), `ports`,
`database` (`engines`, `orm`, `urlEnv`: the NAME of the variable, never its value), `auth`, `packageManager`,
`features`, `confidence`, `evidence` (`file` relative to the stack's folder, `reason`) and `also`. Reports never carry
absolute paths.

## Your own detector, without a pull request

A stack rwa does not know (Phoenix, Deno, Remix...) can be detected by a command you write in any language, speaking
the command-adapter protocol (`rwa.adapter/0`, kind `detector`, operation `detect`, see
[contributing/adapters.md](contributing/adapters.md)):

```
rwa new detector deno                    # ./deno/: adapter.mjs, sample/, golden.json, README, LICENSE
rwa conformance detector --source deno/sample --golden deno/golden.json -- node deno/adapter.mjs
rwa detect path/to/repo --detector "node ./deno/adapter.mjs"
```

`examples/adapters/deno/` is exactly what the scaffold writes and passes the kit (a test keeps it that way). The kit
checks the handshake, error answers, that stacks stay inside the root and cite files that exist, that two runs agree,
and that **the sample folder is unchanged afterwards**. External detectors run only when you pass `--detector` on your
own command line; rwa never takes one from the folder it scans. For the same folder and framework id, the more
confident stack wins.

## Adding a built-in detector (a pull request here)

```
rwa new detector phoenix --builtin
```

writes `src/core/detect/detectors/phoenix.ts`, `test/detect/detector-phoenix.test.ts` and a fixture
`test/fixtures/detect/phoenix/`. Then:

1. Fill the `TODO(adapter)` parts. Read files only, through the `DirView` you get (`text`, `json`, `yaml`, `pkg()`,
   `py()`, `composer()`, `gradle()`, `find()`): bounded, cached, and it refuses paths outside the root. No
   `child_process`, no network (a test greps for them).
2. Add the detector to the list in `src/core/detect/registry.ts` (more specific detectors first) and list what it
   `supersedes`.
3. Make the fixture the smallest real manifest set (no copied third-party code), add one line to
   `test/detect/cases.ts`, ideally with a confusable case next to it (the framework it is most often mistaken for).
4. `UPDATE_DETECT_DOC=1 npm test` regenerates the table below; commit it with a `changes/` fragment.

Checklist for reviewers: no file outside the root is read; no secret value can reach the report; the fixture is
licence-clean; the commands are what the framework's own docs say; confidence is below 0.9 when the match rests on a
dependency name alone.

## Accuracy

The fixtures are small, hand-written manifest sets made for this suite, one or more per detector plus confusable and
negative cases; they say the detectors do what they claim on the layouts below, not how often they are right on real
repositories. A real repository that is detected wrongly is the most useful issue you can open (attach the file list
and manifests, not the code).

<!-- accuracy:start (generated by test/detect/detect.test.ts from test/detect/cases.ts; do not edit) -->
64/64 fixtures detected exactly (every stack, folder, framework id and kind; nothing extra).

| Fixture | What it is | Expected | Exact |
|---|---|---|---|
| `expo` | Expo Router app with prebuilt android/ios | `. react-native-expo mobile-app` | yes |
| `react-native` | bare React Native | `. react-native-expo mobile-app` | yes |
| `nextjs` | Next.js App Router, Prisma, next-auth | `. nextjs web-app` | yes |
| `next-pages-api` | Next.js Pages Router with API routes | `. nextjs web-app` | yes |
| `nuxt` | Nuxt 3 | `. nuxt web-app` | yes |
| `nuxt2` | Nuxt 2 + Vuex store + serverMiddleware | `. nuxt2 web-app` | yes |
| `gatsby` | Gatsby 5 blog | `. gatsby web-app` | yes |
| `vue` | Vue 3 + Vite + vue-router | `. vue web-app` | yes |
| `vue2` | Vue 2 + Vue CLI + vue-router + Vuex | `. vue2 web-app` | yes |
| `angular` | Angular standalone routes | `. angular web-app` | yes |
| `ionic` | Ionic Angular with Capacitor (also an Angular web app) | `. ionic mobile-app`<br>`. angular web-app` | yes |
| `jquery` | jQuery page with no manifest (script tag) | `. jquery web-app` | yes |
| `jquery-npm` | jQuery from package.json | `. jquery web-app` | yes |
| `backbone` | Backbone page in app/ next to a Node server (script tags) | `. backbone web-app` | yes |
| `backbone-npm` | Backbone and Marionette from package.json | `. backbone web-app` | yes |
| `angularjs` | AngularJS 1.x + ui-router, gulp | `. angularjs web-app` | yes |
| `angularjs-bower` | AngularJS 1.x from bower.json + ngRoute | `. angularjs web-app` | yes |
| `sveltekit` | SvelteKit | `. sveltekit web-app` | yes |
| `svelte` | Svelte + Vite (no Kit) | `. svelte web-app` | yes |
| `react-vite` | React + Vite + React Router | `. react-web web-app` | yes |
| `react-cra` | Create React App | `. react-web web-app` | yes |
| `express` | Express + Mongoose + Passport | `. express backend` | yes |
| `fastify` | Fastify + pg | `. fastify backend` | yes |
| `hono` | Hono + Drizzle + SQLite | `. hono backend` | yes |
| `nestjs` | NestJS on Express, TypeORM, MySQL | `. nestjs backend` | yes |
| `koa` | Koa + @koa/router | `. koa backend` | yes |
| `django` | Django + DRF + PostgreSQL | `. django backend` | yes |
| `flask` | Flask + SQLAlchemy + flask-login | `. flask backend` | yes |
| `fastapi` | FastAPI in a package, uv, SQLModel | `. fastapi backend` | yes |
| `laravel` | Laravel + Sanctum, Vue in package.json | `. laravel backend` | yes |
| `wordpress` | WordPress core, a classic and a block theme | `. wordpress web-app` | yes |
| `wordpress-bedrock` | WordPress through Composer (Bedrock) | `. wordpress web-app` | yes |
| `symfony` | Symfony + Doctrine | `. symfony backend` | yes |
| `codeigniter` | CodeIgniter 3 (composer, mysqli) | `. codeigniter backend` | yes |
| `rails` | Rails + Devise + PostgreSQL | `. rails backend` | yes |
| `spring-boot-maven` | Spring Boot (Maven, Java, JPA) | `. spring backend` | yes |
| `spring-boot-gradle-kotlin` | Spring Boot (Gradle Kotlin DSL) | `. spring backend` | yes |
| `android-views` | Android Views + Room | `. android-views mobile-app` | yes |
| `xamarin-forms` | Xamarin.Forms 5 shared project with Shell | `. xamarin-forms mobile-app` | yes |
| `android-compose` | Android Jetpack Compose + Navigation | `. jetpack-compose mobile-app` | yes |
| `swiftui` | SwiftUI app (@main App) | `. swiftui mobile-app` | yes |
| `uikit` | UIKit app (AppDelegate) | `. uikit mobile-app` | yes |
| `swiftui-xcode-nested` | SwiftUI, target folder with its own Info.plist, spaces in names | `. swiftui mobile-app` | yes |
| `flutter` | Flutter + go_router + Riverpod | `. flutter mobile-app` | yes |
| `gin` | Gin + GORM | `. gin backend` | yes |
| `echo` | Echo v4, main in cmd/ | `. echo backend` | yes |
| `fiber` | Fiber v2 + MongoDB | `. fiber backend` | yes |
| `aspnet-core` | ASP.NET Core minimal API + EF Core | `. aspnet-core backend` | yes |
| `axum` | Axum + sqlx | `. axum backend` | yes |
| `actix-web` | Actix Web + Diesel | `. actix-web backend` | yes |
| `django-with-tailwind` | Django with a package.json for CSS only | `. django backend` | yes |
| `fullstack-express-react` | Express server at the root, React client in client/ | `client react-web web-app`<br>`. express backend` | yes |
| `react-native-library` | React Native library (peer dependency, no app entry) | `. react-native-expo library` | yes |
| `expo-module` | Expo module (expo-module.config.json) | `. react-native-expo library` | yes |
| `react-library` | React component library (no react-dom, no app) | `. node library` | yes |
| `python-library` | Python package without a web framework | `. python library` | yes |
| `go-library` | Go module without a web framework | `. go library` | yes |
| `php-library` | Composer package without a framework | `. php library` | yes |
| `rust-crate` | Rust library crate | `. rust library` | yes |
| `swift-package` | Swift package without an app | `. swift library` | yes |
| `empty` | README only | nothing | yes |
| `monorepo-turbo` | Turborepo: Expo + Next.js + NestJS + shared package | `apps/mobile react-native-expo mobile-app`<br>`apps/web nextjs web-app`<br>`apps/api nestjs backend`<br>`packages/ui node monorepo-part` | yes |
| `monorepo-compose` | docker-compose: FastAPI + Vue + Postgres image | `web vue web-app`<br>`api fastapi backend` | yes |
| `monorepo-pnpm-polyglot` | pnpm workspace: Hono + Gin services, Flutter app outside it | `mobile flutter mobile-app`<br>`services/billing gin backend`<br>`services/gateway hono backend` | yes |
<!-- accuracy:end -->
