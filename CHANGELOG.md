# Changelog

## Unreleased

## 0.4.0-alpha.15 (2026-12-19)

### Added

- `rwa detect` recognises Xamarin.Forms applications: the shared project with a `Xamarin.Forms` package reference (the Android, iOS and UWP heads are skipped), its version, Shell, routes and pages.
- `rwa detect` recognises Ionic Angular applications (`@ionic/angular`, Capacitor) as mobile apps, next to the Angular web app they also are, so mobile packs that start from Ionic can be offered.
- iOS captures: a screen can list `expect` labels that must be on screen before a capture of either app counts. A wrong screen is
  opened once more, then the capture fails with what was on screen, so another screen is never judged.
- `django-to-go` pack (Django to Go): a Go port of the Django Ninja RealWorld backend on net/http and pgx, proven 470 of 470 on a hosted runner, with its rules and planted defects.
- `rails-to-go`: a new pack for porting a Ruby on Rails API to Go; its pre-registration for the Ruby China JSON API (the port and the proof follow).
- `wordpress-to-laravel`: a new pack for moving a WordPress site to Laravel with Blade; its pre-registration on the Theme Unit Test site of `wordpress-to-nextjs` (the port and both proofs follow).

### Fixed

- Web to Expo check: a form field is named by its label or placeholder, never by its value, in the web driver, the in-app React Native walker and the comparison, as Chrome's accessibility tree names it. An unlabelled `<select>` ported as a field is no longer reported missing in the original and extra in the port. Pack rule `form.13` (port a select as an enabled `TextInput`, never `editable={false}`).
- Web planted defects: the cra-to-vite runner kept the worst verdict over viewports without `blank`, so a defect whose port pages did not render scored missed; `worst` (fail > error > blank > pass) now lives in the shared mutants-lib.sh, with a test.
- `nextjs-to-laravel`: the example port sends `Cache-Control` as the Next.js original does: none on route handlers and middleware answers, Next.js's values on server action answers and their redirects (rule `http.08`).
- Structure check: a text pair is read the same way on both sides. When either element is interactive (its colour is sampled from the screenshot), the ink sampled on both sides is compared, not a declared colour against a sampled one; an `onclick` on one side only no longer fails identical pixels (#729).
- Web to Expo capture: before typing, the Android capture brings a field into view the way Chrome's `focus()` does on the web side (not at all when it is fully visible, else centred), with an exact scroll of the main scroll view (`scrollBy` in the in-app walker), instead of swiping 40 % of the screen at a time.

### Changed

- `react-web-to-expo` pack: `form.14` gives Chrome's own border, background, colour and padding for controls a page does not style, measured with the new `snippets/ua-controls.mjs` (values in `proof/platform/ua-controls.txt`).

### Docs

- cra-to-vite: planted defects re-run after #746 (run 50423255327): 5 of 11 judged defects caught, 4 errors; relative-base, whose nested pages render blank, is caught.
- `nextjs-pages-to-app-router`: results of the pages-first path (API routes kept in `pages/api`): API 372 of 372 and web 46 of 46 on the ledger, API planted defects 10 of 10 caught. The pack stays experimental while the first path's API proof fails on `Vary`.
- `nextjs-to-laravel`: the committed proof report is ledger run 50421953900 (9 of 47 pass; every remaining difference is `Vary`).
- `nuxt2-to-nuxt3`: ledger runs from main (web 42 of 42, API 40 of 40), their reports, and the remaining Nuxt 3 advisories as exceptions with reasons.
- Posters: Nuxt 2 to Nuxt 3 in the web frontend kind (eleven rows) and the overview; facts, the README row and the verified-packs badge from its ledger runs.

### Internal

- Web planted-defect runs: a defect whose port does not build, capture or judge now prints the tail of its step logs, so the hosted run keeps the reason (`defect_logs` in `scripts/web-proof/mutants-lib.sh`; used by the two nextjs-pages-to-app-router examples).

## 0.4.0-alpha.14 (2026-12-19)

### Added

- `backbone-to-react`: the React 19 port of its first application (Notes, Backbone 1.1.2), its web proof (25 states at two viewports, 50 of
  50 locally and in a hosted preview), seventeen planted defects (17 caught, hosted) and the rules the port log added (`view.11`,
  `router.08`).
- `backbone-to-react` pack (experimental): rules written before the port, and the pre-registered web proof of its first application,
  the Notes application of *Backbone.js Testing* (Backbone 1.1.2, Underscore templates, hash router, REST sync).
- `rwa detect` recognises Backbone.js applications: `backbone` in package.json or bower.json, or an HTML page (at the root or in app/,
  public/, static/, www/) that loads Backbone with a script tag. Marionette is reported as a feature; jQuery in the same folder loses.
- `rwa detect`: a Nuxt 2 application (the `nuxt` package at major version 2) is detected as `nuxt2`, so the plan offers the
  packs that start from Nuxt 2. Nuxt 3 and later applications are unchanged.
- `nextjs-pages-to-app-router`: a second proven path, pages on the App Router with the API routes kept in `pages/api` (application `saas-starter-kit-pages-api`), with its API and web proofs and planted defects PA1 to PA10 and PW1 to PW6.
- `nuxt2-to-nuxt3` pack (experimental): the Nuxt 3 port of Nuxt Hacker News (pages, Pinia store, Nitro server routes), its web
  proof (21 states at two sizes, with and without JavaScript) and API proof (40 requests), and the rules its port log produced.
- `nuxt2-to-nuxt3` pack (experimental): pre-registered on Nuxt Hacker News (21 page states at two sizes, 40 server-route requests, 20 planted defects), with the original's rig and its offline Hacker News API.
- `django-to-go` pack (Django to Go): pre-registration of its API proof on the Django Ninja RealWorld original.
- `laravel-to-go`: a pack for porting a Laravel API to Go (net/http, database/sql with pgx), with a Go port of the Laravel RealWorld backend proven against the original by `rwa prove api` (responses, headers, database rows, mails, webhooks, access matrix) and 17 planted defects.
- `spring-to-ktor` pack (Spring Boot to Kotlin Ktor): pre-registration of its API proof on the RealWorld Spring Boot original.
- `spring-to-ktor` pack: port a Spring Boot backend to Kotlin on Ktor (Exposed, Jackson), with rules for Spring Security's filters as Ktor plugins. Proven on the RealWorld Spring Boot original in hosted CI: 652 of 652 items, 14 of 17 planted defects caught (3 predicted misses).

### Fixed

- The docs site, its facts and `rwa pack done` count planted defects from the newest DEFECTS.md section that cites a hosted run and lists every defect (a re-run table's "This run" column included), else the first table. Before, every table's rows were added together.
- `nextjs-api-to-express`, `nextjs-api-to-fastify`, `nextjs-api-to-hono`: the example ports send JSON as `application/json` without a charset, send no `Cache-Control` on the NextAuth answers, and read a NextAuth POST body only when its content type is JSON or a form, as next-auth 4.24 does (rules `routing.05`, `auth.14`, `auth.15`).
- `nextjs-pages-to-app-router`: the pages-first example port gets patched `semver`, `undici` and `basic-ftp` (through `release-it` 21, a dev tool); `nodemailer` and `i18next` stay on their majors, for the reasons in the port log.
- Docs site: pack pages link each application's run correctly, show the sample's note outside its link, say when an experimental pack's newest ledger proof fails, keep long result lists short, and show a pack's `## Known difference` sections under known gaps.
- Web capture: the static server answers 400 to a path that is not valid percent-encoding (a literal `%PUBLIC_URL%` left in a page) instead of stopping with `URIError` (#614).

### Changed

- `backbone-to-react`: the Notes port keeps Showdown 0.3.1 (no patched release exists for its three advisories) and sanitises its
  output with DOMPurify before rendering; rule `sync.09`.
- `rwa web capture` waits after every load and action for the page's own timeouts of up to 5 s (a toast, a flash message) before it captures, and the Expo capture script captures a state no sooner than 6.5 s after its last action. A native capture cannot be taken inside such a timeout, so transient UI shorter than that is no longer compared on either side.
- `rwa pack done` and the proof check: every scored section of a DEFECTS.md must cite the hosted run(s) it was scored from (a run id), or say "no run cited" for an old local table, which is kept. An `error` result (not judged) counts as decided (#651).
- `react-web-to-expo` pack: four rules from the tenth sample. `a11y.10` keeps a closed off-canvas menu mounted when the web only moves it off screen, `a11y.09` says which web state becomes which `accessibilityState` (`aria-current` none), `text.14` decides a glyph before a label by its parent's `display`, and `stack.10` builds a top bar from the CSS box model.
- Ledger freshness: an item is flaky only when its result differed between runs with the same judge commit and port tree; items that changed when the judge or the port changed (a stricter judge, a fix) are listed apart as `changed`. Pack pages show the two separately.
- flutter-to-expo on iOS: headline styles ask for Flutter's optical size 29 through React Native's `fontVariationSettings`; check
  circles and labelled cards expose Flutter's iOS semantics (switch value, container with the label first); stat tiles are centred
  like Flutter's `Row`.
- The gating judge self-test keeps the placeholder elements of empty iOS text fields, as a proof sees them: **87 of 123 planted defects caught (70.7 %)**, false alarms 4 of 15 benign and 0 of 5 clean, real 6 of 6. The earlier set without them (84 of 115, 73 %) is reported with `RWA_SELFTEST_PLACEHOLDERS=0` (#514).
- App proofs: `"textBoxRule": false` in a config turns off the text-box rule of the frame check (for React Native on both sides, where both report the same text box); the report then lists no text-box waiver. The rule's reason now names Compose and Flutter, not only SwiftUI. coronika (react-native-to-expo) sets it.
- Web planted defects: a port page that did not render (blank, or the application's own error page: an uncaught exception and none of the original's landmarks and headings) while both sides were captured and the original loaded is marked `notLoaded: "port"`; runners print `blank`, and the row counts as caught when the clean control rendered the same states. A missing capture, an original that did not load or a build failure stays `error`. Proof verdicts do not change: such a state still fails.
- Web capture: the element tree reads open shadow roots, as they are drawn and read by a screen reader (the flat tree: a host's shadow children, the nodes assigned to a slot, with the slot's look). The Next.js App Router's route announcer is now in the tree, like the Pages Router's; a control is named by the text slotted into it. Closed shadow roots stay out (#637).

### Docs

- cra-to-vite: planted defects re-run after the capture-server fix (#614): 4 of 10 judged defects caught, 5 errors (run 50371037777).
- cra-to-vite: planted defects re-run after #696 (run 50400053056): 4 of 11 judged defects caught, 4 errors; relative-base passed every check this time (recorded, not explained yet).
- vue2-to-vue3, angularjs-to-react, jquery-to-react (both applications): planted defects re-run on hosted runners and cited (#651): vue2-to-vue3 11 of 16, angularjs-to-react 12 of 14, jquery-to-react 10 of 14 and 14 of 16. The earlier local tables are kept.
- Docs: "How we keep ourselves honest" dates its live statuses, says most (not every) verified packs have a planted-defect score, and cites both judge-change rules.
- Docs: "How we keep ourselves honest", the times our own numbers went down (the stricter header check, the planted-defect scoring guards, the A/A rule, poster labels, known differences), with the pull requests behind each.
- Docs: "How we keep ourselves honest" records that the last four API surfaces proved before the stricter header check passed it when run again.
- Docs: web to Expo "What is proven" covers samples 3 to 10 (one GO, seven NO-GO), with sections for samples 8, 9 and 10.
- `react-web-to-expo`: the eleventh sample's port (ExpenseFlow), made from the pack alone by a fresh agent, with its launch table and no-copying audit.
- express-to-axum, express-to-go, codeigniter-to-laravel and gatsby-to-nextjs (API) proved again from main under the stricter header check: 675 of 675, 593 of 593, 199 of 199 and 103 of 103 (ledger runs 50379298518, 50379320133, 50381955732, 50381974833); reports, facts and posters from those runs.
- nextjs-pages-to-app-router: the Vary header every App Router response carries is written up as a known difference (issue #638).
- react-native-to-expo: text width (issue #639) and the keyboard inset are written up as known differences.
- `laravel-to-go`: the committed report is the ledger run from main (471 of 471).
- `nextjs-api-to-express`, `nextjs-api-to-fastify`, `nextjs-api-to-hono`: the committed proof reports are the ledger runs after the port fixes (19 of 199 pass, the other 180 differ only in the `Vary` header Next.js sets on every App Router response); `nextjs-to-laravel`'s note now says which of its `Cache-Control` differences a Laravel port can match.
- `nextjs-pages-to-app-router`: pre-registration of a second path, pages moved to the App Router with the API routes kept in `pages/api`, with its predictions and sixteen planted defects.
- nextjs-pages-to-app-router: web ledger run 50403722492 on main passes 46 of 46 since the element tree reads open shadow roots (#637); the committed web report is that run's. The pack stays experimental: its newest API ledger run fails (`Vary`).
- Posters: Backbone.js to React (verified, 50 of 50) in the web frontend kind and the overview, Laravel to Go in the Rust and Go kind and
  the overview; jQuery to React shown as experimental after its second application's failed run. A ten-row kind layout, and tighter
  overview gaps when 18 px rows do not fit.
- README: poster descriptions match the posters again (Symfony to Laravel on the full-stack illustration, the new web, mobile and Rust packs, experimental packs named as such).
- `spring-to-ktor`: the committed report is the ledger run from main (652 of 652); Spring Boot to Kotlin (Ktor) on the backend posters.

### Internal

- The proof check prints the ledger commit it read (`rwa ledger pull` writes it to `proofs/.commit`), and a demotion it reports names each error finding behind "N error(s) in this check".
- jquery-to-react: the planted-defect runners fetch the port's pinned stylesheets on a fresh machine, as the port's build does (#651).
- The Ledger facts workflow also refreshes each committed showcase report the proof ledger contradicts, from the ledger entry's own report and its run's artifact (`scripts/refresh-showcase.mjs`), unless the pack names a `Showcase run:`; a new ledger run no longer turns main red until a report is swapped by hand.
- vue2-to-vue3 and jquery-to-react: the planted-defect runners capture the original themselves on a fresh machine, and the angularjs-to-react runner copies its stylesheet where the port's build looks for it, so all three run in the hosted web-mutants workflow (#651).

## 0.4.0-alpha.13 (2026-12-18)

### Added

- API proofs: two new probes reach protocol answers on every endpoint, outside `probes.maxPerRequest`: a 405 (another
  method) and a 415 (the JSON body sent as `text/plain`). A shared RealWorld edge corpus
  (`examples/corpora/realworld-edges.api.json`) adds mixed-case credentials, an ordered feed of three articles, tags that
  are prefixes of each other and an unfavourite of a favourited article; the config-requests importer takes
  `options.pathPrefix` so one corpus serves `/api` and prefix-less applications.
- `react-native-to-expo` pack (experimental): the Expo SDK 58 port of coronika (bare React Native 0.63) with rules for native modules, React Navigation 5 to 7, the edge-to-edge window and modals, and the 0.63 to 0.88 text-engine difference; hosted emulator proof red at 2 of 26 screens (text width, issue #639), planted defects 14 of 16 caught.

### Fixed

- Android planted defects: a defect build whose APK content equals the faithful build (the defect did not reach the bundle) scores `error` ("defect not in the build"), never caught or missed.
- Android planted defects: a defect whose capture showed another app (the port or the original was not in front: a crash at start, a missing install) now scores `error`, never `caught`.
- django-to-express: the port adds the headers Django's middleware adds (helmet with the four Django defaults, `Vary: origin`, `Vary: Cookie` on the article list), so its proof passes the stricter header comparison; new rules `headers.01` to `headers.03`.
- iOS planted defects: a defect whose proof stopped before judging (the port not running after a relaunch, an install failure) now has no result and scores `error`, instead of reusing the screen's previous iteration.
- API proofs: a cookie `Expires` (or an `Expires`/`Retry-After` date) on a response without a `Date` header is now measured from the time the harness received the response, so the same lifetime compares equal whether or not a side sends `Date` (Puma sends none), and a different or missing lifetime is still a finding. Before, such an `Expires` counted only as present.
- rails-to-axum and rails-to-express: a JSON request to a path outside `/api` that no route takes gets the empty 404 of the original's catch-all route (`home#error_404`), not the PublicExceptions page; rule `headers.07`.
- rails-to-express: the port adds the headers of each layer of the original's Rack stack (Rails default headers, Rack::ETag, `Vary: Accept`, rack-cors `Vary: Origin`, Doorkeeper's `no-store`) and its session and `user_id` cookies, so its proof passes the stricter header comparison; new rules `headers.01` to `headers.06`.
- Web compare: a state whose capture has no visible element (the page did not load) is "not captured", never judged as a page. Web planted defects: a defect whose page did not load or whose build failed scores `error`, not caught.

### Docs

- nextjs-api-to-express, nextjs-api-to-fastify, nextjs-api-to-hono, nextjs-to-laravel and wordpress-to-nextjs are experimental after their 18 Dec ledger runs under the response-header comparison: committed reports, facts, posters, badge and README table updated, and each proof page explains the Next.js `Vary`/`Cache-Control` difference (#638). The full-stack hero poster now shows Symfony to Laravel.
- The proof pages of eight more packs (django-to-express, django-to-fastapi, express-to-fastify, express-to-hono, express-to-nestjs, laravel-to-express, spring-to-nestjs, symfony-to-laravel) name the ledger runs that re-proved them under the stricter header comparison.
- rails-to-axum and rails-to-express: the committed proof reports are the ledger runs of 18 Dec (905 of 925, fail); the 20 findings left are the cookie comparison without a `Date` header (#612).
- Posters, facts, the verified-packs badge and the README pack table show rails-to-axum and rails-to-express as experimental after their 18 Dec ledger runs; the overview names the Rails-to-Axum row Rails / Axum so "experimental" fits its column.
- rails-to-axum and rails-to-express are verified again (ledger runs of 18 Dec, 953 of 953 each): committed reports, facts, posters, badge and README table updated.

### Internal

- Android proof: a light, all-screens run of `examples/coronika-expo` for its pinned source on the pixel_6 profile is recorded for `react-native-to-expo`; its ledger stack names the original's React Native and the port's Expo and React Native.
- The session tests of the three nextjs-api ports tamper with the ciphertext instead of the last two characters of the token, which left the token valid about once in 430 runs (issue 644).

## 0.4.0-alpha.12 (2026-12-18)

### Added

- New pack `react-native-to-expo` (experimental): the pre-registration of its first proof, an old bare React Native 0.63 application (coronika) moved to Expo SDK 58, with the original's pinned 2020 build, seed and flows.

### Fixed

- django-to-fastapi: the port adds the headers Django's middleware adds (security headers, `Vary: origin`, `Vary: Cookie` on the article list, also on the 500 page) and fills `Allow` on a 405 again, so its proof passes the stricter header comparison; new rules `headers.01` to `headers.04`.
- express-to-fastify: the port sends finalhandler's `Content-Security-Policy` and `X-Content-Type-Options` with its 404 page, so its proof passes the stricter header comparison; new rule `headers.01` and `stacks/express` `keep.06`.
- express-to-hono: the port sends finalhandler's protection headers with its 404 page and `charset=utf-8` on JSON as Express does, so its proof passes the stricter header comparison; new rules `headers.01`, `headers.02`.
- express-to-nestjs: the port sends finalhandler's protection headers with its 404 page, so its proof passes the stricter header comparison; new rule `headers.01`.
- flask-to-axum: the port sends the CORS headers flask-cors sends (also without an `Origin`), so its proof passes the stricter header comparison; new rules `headers.01`, `headers.02`.
- flask-to-fastapi: the port sends the CORS headers flask-cors sends (also without an `Origin`, and on the 500 page), so its proof passes the stricter header comparison; new rules `headers.01`, `headers.02`.
- laravel-to-axum: the port adds the headers Laravel adds (HandleCors `Vary: Origin` with credentials, Symfony's `Cache-Control: no-cache, private`), so its proof passes the stricter header comparison; new rules `headers.01`, `headers.02`.
- laravel-to-express: the port adds the headers Laravel adds (HandleCors `Vary: Origin`, `Cache-Control: no-cache, private`) and sends JSON as `application/json` without a charset, so its proof passes the stricter header comparison; new rules `headers.01` to `headers.03`.
- rails-to-axum: the port adds the headers of each layer of the original's Rack stack (Rails default headers, Rack::ETag, `Vary: Accept`, rack-cors `Vary: Origin`, Doorkeeper's `no-store`) and its session and `user_id` cookies, so its proof passes the stricter header comparison; new rules `headers.01` to `headers.06`.
- spring-to-axum: the port writes the headers Spring Security writes on every answer (cache trio, nosniff, frame options) and Tomcat's `Content-Language` on its 400 page, so its proof passes the stricter header comparison; new rules `headers.01`, `headers.02`.
- spring-to-go: the port writes the headers Spring Security writes on every answer and Tomcat's `Content-Language` on its 400 page, so its proof passes the stricter header comparison; new rules `headers.01`, `headers.02`.
- spring-to-nestjs: the port writes the headers Spring Security writes on every answer and applies CorsFilter (`Vary` on every answer), so its proof passes the stricter header comparison; new rules `headers.01`, `headers.02`.
- symfony-to-laravel: the port sets `Expires` where Symfony's session listener does (session used, 405 page), so its proof passes the stricter header comparison; new rule `http.08`.

### Docs

- The proof pages of django-to-axum, flask-to-axum, flask-to-fastapi, laravel-to-axum, spring-to-axum and spring-to-go name the ledger runs that re-proved them under the stricter header comparison.
- flask-to-fastapi and spring-to-axum: two comments of the new header rules now point at the right rule and name where Tomcat's `Content-Language` comes from.

## 0.4.0-alpha.11 (2026-12-18)

### Added

- `cra-to-vite` pack (experimental): the Vite port of Koa-React-Notes (60 of 60 states locally, 10 of 15 planted defects caught), with rules from its port log: Sass `~` imports, libsass colour keywords, the classic JSX runtime for React 16, CommonJS packages under Vite 8.
- flutter-to-expo on iOS: the "iOS proof" workflow can now build a Flutter original for the simulator (`original_build`, `from_framework: flutter`), run planted defects for an Expo port, and build and capture a platform probe app (`platform_probe`). The pack gains iOS rules taken from the Flutter, Skia and React Native sources, plus one measured with a probe (elevation shadows). The Streaks port's iOS proof is not passing yet; see the pack's proof README.
- Pack `nextjs-pages-to-app-router`: the App Router port of boxyhq/saas-starter-kit with an API proof (route handlers, NextAuth, the middleware) and a web proof (23 states, two viewports) from the same port, and the rules the port turned up (body parser and 405s in route handlers, the refreshed session cookie, React 18 runtimes in libraries, the locale prefix).
- `gatsby-to-nextjs`: the Next.js port of the lumen blog (Gatsby 5.14 to a static Next.js 16 export) with its web and API proofs and planted defects, and rules for the data layer, `createPages`, the `gatsby-ssr`/`gatsby-browser` APIs and Gatsby's image addresses.

### Fixed

- `scripts/changelog.mjs check`: accept changelog fragments whose slug starts with `readme` (such as `changes/readme-anything.md`) while still skipping `changes/README.md`.
- django-to-axum: the port adds the headers Django's middleware adds (security headers, `Vary: origin`, `Vary: Cookie` on the article list), so its proof passes the stricter header comparison; new rules `headers.01` to `headers.03`.

### Changed

- `rwa prove api` compares every response header a client acts on, not only four: CORS, `accept` and `allow`, caching
  (`cache-control`, `expires`, `vary`, `pragma`), browser protections (HSTS, CSP, `x-content-type-options`, ...),
  `content-type` parameters, `content-disposition`, `retry-after`; Set-Cookie comparison is on by default and compares
  cookie lifetimes. `normalise.headers` now adds names to that list instead of replacing it. Proofs that passed may now
  report header findings: read them as real differences.
- `cra-to-vite`: the proof port of Koa-React-Notes moves to patched dependencies (axios 1.22, uuid 14, lodash 4.18, moment 2.31, path-to-regexp 1.9); the original stays at its pin.

### Docs

- Web to Expo, tenth sample: the registered install command is `npm install` (the original has no lockfile); the first dispatch stopped there before anything was compared. Disclosed in the pre-registration.
- react-web-to-expo: the tenth sample's registered run (FitPulse): NO-GO, 0 of 13 states.

## 0.4.0-alpha.10 (2026-12-18)

### Added

- `angularjs-to-angular` pack: the Angular 22 port of the AngularJS RealWorld application and its rules; first hosted run 38 of 38 states pass at 0 px, 14 of 18 planted defects caught.
- New pack `angularjs-to-angular` (pre-registered): AngularJS 1.x to Angular, proven on the AngularJS RealWorld application; the port follows.
- Django to FastAPI: rules for Django REST framework originals and SQLAlchemy with Alembic ports (`drf.*`, `lists.*`, `fields.*`,
  `tags.*`, `orm.*`, `sess.*`), from a port of Baby Buddy's REST API (`examples/api-django-to-fastapi-babybuddy`), the pack's
  second application.
- `cra-to-vite` pack (experimental): rules written before the port, and the pre-registered web proof of its first application,
  Koa-React-Notes (Create React App 3.4 with CRACO, TypeScript, Sass and CSS Modules, environment variables).
- `rwa detect`: recognises Gatsby sites (`gatsby` in package.json), with `src/pages`, `src/templates` and `gatsby-node` as the places pages come from.
- New pack `nextjs-pages-to-app-router` (pre-registration): Next.js Pages Router to App Router, first application boxyhq/saas-starter-kit, proven on both pages (web) and endpoints (API).
- New pack `android-views-to-compose` (experimental): classic Android applications (XML layouts, Activities and Fragments, Java or Kotlin, Support Library or AndroidX views) to Jetpack Compose, with a TextView-equivalent text helper, an alignment tool and rules measured on a port of Minimal-Todo (`examples/minimal-todo-compose`, pre-registered: 8 screens in light and dark, 10 planted defects).
- Pack `codeigniter-to-laravel` (experimental until the ledger runs on `main`): a Laravel 13 port of a CodeIgniter 3 invoicing
  application, with rules from its port log (`ci.*`, `view.*`, `keep.*`); hosted previews pass the web proof (40 of 40) and the API
  proof (199 of 199); 17 of 22 planted defects caught.
- `gatsby-to-nextjs`: pre-registration of the first application, the lumen blog starter (Gatsby 5.14) at its last Gatsby commit: 16 page states on two viewports and 103 addresses (pages, feed, sitemaps, manifest, icons, images), with 22 planted defects written before the port.
- App ports: the porter's launch step before a registered run (`contrib.pack-app.05`). For Expo ports `.github/workflows/port-launch.yml` builds the port, opens every route of the flow and reaches every state on the hosted emulator, and returns screenshots and an opens/reached table, with no original and no comparison. react-web-to-expo: `a11y.08` (a toggle with `aria-pressed` sets `selected`).

### Fixed

- Android app proofs: when the installed port is signed with another key, `adb install -r` refused the new build and the old one was captured; the port is now uninstalled and installed again (the original is never touched). Planted-defect runs: a defect whose proof stopped before judging is scored as an error instead of taking the clean port's earlier result.
- `rwa detect`: a React app built with react-scripts (Create React App, also under CRACO) is offered the packs that start from `cra`.
- Web to Expo capture on Android: typing into a field brings it into view first, as a tap does (a field below the fold could not be typed into).
- `rwa new proof <id> --from <proof>` renames every container, network and host port of the copied proof (its database port
  too) to the new proof's own, and no longer copies the source's planted defects (`planted/`, `planted-bugs.api.json`), so
  the two proofs can run on one host.
- Port launch step: a state whose route does not open is reported without two more launches, and the tables are written after every route and state, so a launch that reaches its time limit still returns them.
- API proof rigs on SQLite (flask-to-fastapi, spring-to-nestjs, spring-to-go, spring-to-axum, the RealWorld example) print a
  password hash stored as a BLOB as its text, so the `bcrypt-cost` column treatment compares the cost instead of only the length.

### Changed

- iOS app proofs: an empty text field is named by its placeholder in the element frames, as on Android, so a changed placeholder is a missing element instead of passing unseen.

### Docs

- react-web-to-expo: the tenth sample's port (FitPulse, 13 states), from the pack alone, with its launch table and a no-copying audit, before its one run.
- Web to Expo: the tenth sample (FitPulse, 13 states) is pre-registered before its port, the first with the porter's launch step (`packs/react-web-to-expo/proof/fitpulse/PREREG.md`).
- Proof posters: a real application on a poster, not an illustration. Actual Budget's web client (React (Vite) to Next.js),
  split capture of the original and the port from ledger run 50174439050, light and dark, with every number read from its
  ledger entry (`brand/posters/proof-entries.json`, checked against the ledger by the brand build and `scripts/check-proofs.mjs`).
  In the README ("Proved on a real application"), the docs home and the "What's verified" page.

## 0.4.0-alpha.9 (2026-12-17)

### Added

- React (Vite) to Next.js: a third application, Actual Budget's web client, ported (entry, routing and build; its components kept) and
  proved on a hosted branch run, 24 of 24 states at two viewports, with eleven seeded defects; nine new rules from its port log
  (`routing.18`, `routing.19`, `render.09`, `render.10`, `config.08` to `config.11`, `check.11`).
- API proofs: a proof folder can be a pack's second application (`"app": "<slug>"` in `proof.json`); the hosted run records it in
  the ledger entry, and `rwa pack done` counts that folder's `port/` as port code.
- `rwa detect` recognises CodeIgniter 3 applications (composer `codeigniter/framework` or `pocketarc/codeigniter`, or a bundled
  `system/core/CodeIgniter.php` 3.x), with their controllers, database driver and run command.
- Flows: the header tag `rwa-settle-insets` makes every Android capture of a flow wait, on both apps, until the window has its status-bar inset (read from the system at run time); a capture that never settles is marked `"settled": false` and still judged.
- Pack `codeigniter-to-laravel` (experimental): pre-registered before its port. One invoicing application on CodeIgniter 3.4, 20 page
  states on two viewports and 114 requests with the database and the access matrix; the original checked against itself on hosted runs.
- New pack `laravel-to-axum`: port a Laravel backend (form requests, Eloquent, API resources, events and mail) to Rust (Axum, Tokio, sqlx with PostgreSQL), with a RealWorld port proven against the original including its mails and webhook calls, its pre-registration, port log and planted defects.
- New pack `rails-to-axum`: port a Ruby on Rails JSON API (Doorkeeper, Devise, CanCan, jbuilder, ActiveRecord callbacks) to Rust (Axum, Tokio, sqlx with PostgreSQL), with Ruby China's API proven against the original, its pre-registration, port log and planted defects.
- `rwa poster` and the brand build need Node 22 or later, because they drive Chrome over Node's global WebSocket. On Node 20 they now stop with that message instead of hanging with Chrome left running. The rest of `rwa` still runs on Node 20. `rwa poster --theme dark` renders the dark poster.
- `vue2-to-vue3` pack (experimental): the Real World Vue.js Boilerplate ported from Vue 2.6 (Vuex, Vue Router 3, Vue CLI 4)
  to Vue 3.5 (Pinia, Vue Router 4, Vite), with its web proof, rules from the port log and the migration build, and 16
  planted defects.

### Fixed

- Android app proofs: when the app under test is not the window in front after a launch (the launcher or another app), the screen is opened once more (recorded as `reopened` in result.json); if it is still not in front, the screen fails with a reason naming what was in front (and the last crash log lines are printed), instead of being judged on a picture of another app, and such a reference is never reused.
- Web capture: content that is not rendered although it has a box (the content of a closed `<details>`, a `content-visibility: hidden` subtree) is not listed; a closed `<details>` lists its summary only.

### Changed

- App proofs: a failed ink, diff-cluster or flat-surface check now names the labelled elements that hold its differing pixels, and what the port has in their place (`ink match 98.2% < 98.5%, mostly in "Today" (72 %)`). Verdicts and thresholds are unchanged.
- App proofs are stricter: a labelled element whose ink is another colour in the port (a small label painted in the muted grey instead of the text colour) now stops the screen from passing. Measured noise and catches: docs/trust/text-colour.md.
- `vue2-to-vue3` example port: axios 1.22 instead of 0.19.2 (security advisories); the original keeps its pinned version.

### Docs

- Django to FastAPI: a second application, Baby Buddy (Django REST framework), is pre-registered before its port, with its rig, its
  corpus of 242 requests and a database mapping that includes the schema (`packs/django-to-fastapi/proof/babybuddy/PREREG.md`).
- react-web-to-expo: the ninth sample's port (AdminCore, 12 states), written from the pack alone, with its port log and a no-copying audit, before its one run.
- Web to Expo: the ninth sample (AdminCore, 12 states) is pre-registered before its port, with its judge commit, flow hash and criteria (`packs/react-web-to-expo/proof/admincore/PREREG.md`).
- Web to Expo: the ninth sample's one run (AdminCore, run 50148417059) is recorded: 0 of 12, NO-GO; the port never opened its first screen (a `src/app` folder taken by Expo Router as the routes folder); new pack rule `routing.13`.
- Posters come in a light and a dark theme, built from one source. The light poster stays at `<name>.png` and the dark one is `<name>-dark.png`. The README and the docs site show the one that fits the reader's colour scheme. The blue poster background is retired. The GitHub social preview is the web illustration in the dark theme. `node brand/poster.mjs <pack> --theme dark` renders one pack poster dark.

## 0.4.0-alpha.8 (2026-12-17)

### Added

- `rwa detect`: a Vue 2 application (the `vue` package at major version 2) is detected as `vue2`, so the plan offers the
  packs that start from Vue 2 (`vue2-to-vue3`). Vue 3 applications are unchanged.
- `jquery-to-react`: a second application (EmpAdmin, a one-page admin with a Bootstrap 3 modal and pagination.js), and the rules it proves:
  the Bootstrap modal (`modal.01`, no longer docs only), pagination.js (`pagination.01`), inline handlers a selector needs (`dom.21`), a
  hydrated body with nothing after `</body>` (`dom.22`) and templates read as the DOM they produce (`dom.23`).
- Proof ledger: entries record the original they ran against (repository and pinned commit), and `pack.yaml` can declare `applicationAliases` for entries recorded under a wrong application name. An alias counts only when both entries have the same original (recorded, or read with git at the judge commit of an older entry); otherwise `rwa pack check` reports an error. `nextjs-to-laravel` declares the first alias and reads `verified`.
- New pack `django-to-axum`: port a Django (django-ninja) backend to Rust (Axum, Tokio, sqlx with PostgreSQL), with a RealWorld port proven against the original including its mails and webhook calls, its pre-registration, port log and planted defects.
- New pack `flask-to-axum`: port a Flask backend (webargs, marshmallow, flask-jwt-extended, SQLAlchemy) to Rust (Axum, Tokio, sqlx), with a RealWorld port proven against the original on SQLite, its pre-registration, port log and planted defects.
- `symfony-to-laravel`: the Symfony Demo application ported to Laravel 13, with a web proof (27 states, phone and desktop) and an API proof (135 requests, the schema, mail, cookies, the access matrix), 87 rules from the port log, and planted defects on both proofs.
- Trust: planted-defect lists, written and committed before any run, for five more API packs (express-to-fastify, django-to-fastapi, flask-to-fastapi, laravel-to-express, spring-to-nestjs: 14 each) and seven more web defects for angular-to-react and react-vite-to-nextjs. A hosted workflow (web-mutants.yml) runs a web example's mutants.sh and keeps the table as an artifact. The API rigs gained `restart new` for the seeded-defect runner.

  App ports: the Streakly Compose port gains 15 planted defects (`defect-patches.json`, scored through `defects.json` by the hosted emulator proof with `defects: true`), planted by `scripts/android-defect-patch.mjs` when `build.sh` runs with `RWA_DEFECT=<id>`.
  The Streakly Flutter port gets 15 as well (its `build.sh` rebuilds instead of reusing an earlier APK when a defect is planted or restored).
  The Streakly SwiftUI port gets 16, run by a new `defects` input of the hosted iOS proof (`scripts/ios-defects.sh`).
- Trust: committed caught/missed tables with the reason for every miss for the planted defects of express-to-fastify (10 of 14), flask-to-fastapi (11 of 14), spring-to-nestjs (11 of 14), laravel-to-express (12 of 14), django-to-fastapi (12 of 14), angular-to-react (13 of 15), react-vite-to-nextjs (14 of 16), expo-to-compose and expo-to-flutter (see each `DEFECTS.md`, hosted runs linked inside). The web defect script writes its compare output to a file and starts with an unmodified control row.
- `vue2-to-vue3` pack (experimental): rules written before the port, and the pre-registered web proof of its first application,
  the Real World Vue.js Boilerplate (Vue 2.6, Vuex, Vue Router 3, Vue CLI 4).
- `wordpress-to-nextjs`: the first application, the Theme Unit Test site on WordPress 7.2 with Twenty Twenty-One, moved to a Next.js
  application with its content in the application (example port under GPL-2.0-or-later, like the original). New rules for the content
  export (`export.01`-`export.10`), templates and styles (`templates.01`-`templates.08`), feeds and sitemaps (`feeds.01`-`feeds.10`) and
  the Next.js server (`server.01`-`server.06`), and the API proof folder `examples/api-wordpress-to-nextjs` (1,272 addresses).

### Fixed

- Android captures: a focused text field's blinking cursor no longer lands at a random phase. Both apps are captured with the cursor visible, and the cursor is compared; a cursor on one side only stays a difference.
- `angularjs-to-react`: the Conduit proof is the pack's first application, so its config has no `app`.
- Security: the seeded-defect workflow uploaded the whole runner temp folder, which included the checkout's git credentials file (the job token, valid only while the job runs). It now uploads only its results and checks out without persisting credentials; a test forbids uploading the whole temp folder.
- `rwa pr ready` copies the "Not covered" list of a pack's `proof/README.md` into the pull request body; a starter pair stays valid after it gets its pack.
- `rwa report convert`: a config without flat colours (`flats` absent, shown as "auto") now gives a valid proof report (an empty `flats` list and a note that flats were detected per screen) instead of failing validation with "expected array, got string".
- Web to Expo capture on Android: a flow's tap goes to the control the app declares in its in-app tree (a pressable Text link is a control even when uiautomator does not call it clickable), scrolls it into view first as the web driver does, and typing no longer leaves the device out of touch mode (which made the next launch focus and scroll a table).
- Web capture: CSS generated text (`::before`, `::after` literal strings) is part of an element's accessible name, its shown and own text and its look, as browsers compute accessible names; counters, `attr()`, quote marks and icon-font glyphs are left out. Evidence: docs/trust/expo-generated-content.md.
- `jquery-to-react`: the job board proof is the pack's first application, so its config has no `app` (only a later application sets one).
- `jquery-to-react`: the job board port hydrates its sign-in and sign-up pages without rewriting input attributes, so their pixels no longer depend on the machine (rule `dom.24`).
- `angularjs-to-react`, `jquery-to-react`: the entries whose web proof named the first application by mistake (`conduit`, `job-listing`) count as the first application (`applicationAliases`), so each pack shows its real number of applications.
- `rwa pack check`: fails a pack whose web proofs do not name exactly one first application (the one web-proof.json without `app`; every later application sets its own).
- Posters: the overview scales its rows to the tallest column so nothing overlaps at any size, the build now fails on any layout problem, and the Rust target is labelled "Rust (Axum)" everywhere.

### Changed

- Packs: a copyleft original (WordPress is GPL) is allowed when the pre-registration names its licence, the example folder fetches it at its pin and carries that licence in its own LICENSE file (card contrib.pack.07, `rwa pack done`, `rwa pack check`). A shipped pack never includes its `examples/` folder.
- react-web-to-expo pack: rules from the eighth sample: `text.13` (an icon inside a title stays a nested Text in the title), `form.11` (a dialog's scrolling body keeps its submit button inside a ScrollView), `form.12` (a date field without a width gets Chrome's measured date width, `snippets/date-width.mjs`).
- Reports: the reason for missing elements now names them and what the port has instead (`1 RN element(s) missing in the native hierarchy: "Title"; the port has "Name"`). Verdicts and thresholds are unchanged.
- Web structure check: matched images must have the same accessible name (`alt`, `aria-label`) on both sides when both trees come from the web driver; an emptied alt was not seen before (#306). Stricter only; no committed verdict flips.

### Docs

- React (Vite) to Next.js: a third application, Actual Budget's web client, is pre-registered before its port, with 12 states at two
  viewports, its own sync-server and a made-up budget, and the original's noise floor (0 px in 24 of 24)
  (`examples/api-react-vite-to-nextjs/actual-budget/PREREG.md`).
- react-web-to-expo: the eighth sample's port (GroceryMart, 15 states), written from the pack alone, with its port log and a no-copying audit, before its one run.
- Web to Expo: the eighth sample (GroceryMart, 15 states, the web drawn at the hosted emulator's app area) is pre-registered before its port, with its judge commit, flow hash, criteria and the search that found it (`packs/react-web-to-expo/proof/grocery/PREREG.md`).
- Web to Expo: the eighth sample's one run (GroceryMart, run 50081006297) is recorded: 0 of 15 states pass, NO-GO, with what failed (`packs/react-web-to-expo/proof/grocery/run`).
- Posters: the tennis-shop capture on the web hero is replaced by four illustrated posters, one per kind of migration (a finance console, an API console, a shop admin and a banking application on phones). The applications are invented and drawn in `brand/src/illustrations.mjs`; each poster is labelled "Illustration", names a verified pair and shows only totals from the proof ledger. The web one is also the GitHub social preview. The Driftnote capture poster is unchanged.
- `jquery-to-react`: the EmpAdmin proof page records its hosted preview.
- `jquery-to-react`: the showcase report is the passing first-application ledger run after the hydration fix (run 50101104715, 36 of 36).
- `jquery-to-react`: the showcase report is the newest first-application ledger run (run 50076864470: fail, 35 of 36), as the ledger records it.

### Internal

- react-vite-to-nextjs: the tennis shop's first local and hosted branch reports move to `examples/api-react-vite-to-nextjs/tennis-shop/results/`, so the pack stays under 1 MB and can take a third application.

## 0.4.0-alpha.7 (2026-12-17)

### Breaking

- `verified` now needs the newest proof of every surface a pack claims (ios, android, web, api), for every application, so a later API pass can no longer hide an earlier web failure of a full-stack pack. Ledger entries record `surface`, set by `rwa ledger add` from the workflow that was recorded and never from the uploaded file; older entries read as the surface their workflow (or mode) implies. `pack.yaml` can list `surfaces:` (`platforms:` still works; default: an API pack `api`, an app pack its target's natural ones, checked by `rwa pack check`, and `--strict` asks for them when the target has none). A missing surface keeps a pack experimental with the reason "no android proof yet"; the catalog, the README table and the docs site show it as "iOS ✓, Android ✗ (4/5)". flutter-to-expo, nextjs-to-expo, react-web-to-expo and expo-to-flutter claim iOS and Android.

### Added

- `android-proof.yml` takes `defects`: after the proof it builds the port once per planted defect (`RWA_DEFECT=<id>`, listed in `defects.json` next to the config), proves only the screen it touches and prints a caught/missed table (`scripts/android-defects.mjs`). Defect runs are never recorded in the ledger.
- `android-proof.yml` takes `flows`: Maestro flow files run on the original and the port after the proof (`rwa flows run`, checkpoints judged like screens), as `ios-proof.yml` already does.
- `angularjs-to-react`: the AngularJS RealWorld application ported to React 19 and checked in 18 scripted states at two viewports (36 of 36 at 0 px in the first local run), with 14 seeded defects of which 12 are caught, eight of them behaviour. New rules for what AngularJS 1.5 renders (ng-hide, transclusion spans, whitespace) and for ui-router addresses React Router cannot match.
- New pack `angularjs-to-react` (experimental): the AngularJS RealWorld application is pre-registered as its first proof, with 18 scripted states at two viewports (filled forms, the API's validation errors, tags added with Enter, pagination, an unknown address), before any port exists.
- API proofs: `match:<regex>` captures read a value from the body text (a CSRF token in a server-rendered form); web captures wait for the page an action loads (a form submit, a link) before the next action.
- Hosted workflow `api-mutants.yml`: runs the seeded-defect check of a proof folder on a GitHub runner (Docker), result as an artifact.
- API proofs: a proof folder can name a lock file as `buildCache` in `proof.json`; the hosted run then caches the port's Docker build layers under its hash (restored by the untrusted build, written only by a trusted job for the dispatched commit).
- Corpus importer `examples/adapters/config-requests`: a proof replays the hand-written requests of another proof's config (same ids, same bodies) instead of a copy, so two ports of one original share one corpus.
- The pack path for contributors and their agents: step cards from choosing the original application to submitting (pre-registration, port log, proof, planted defects, what to do when a proof fails, the hosted run), one card per proof kind (api, web, app), `rwa pack done <id>` as the definition of done (blocking in `rwa pr ready` for a pack without a proof on main), and PREREG.md, PORT-LOG.md and DEFECTS.md written by `rwa new pack`.
- Web-to-Expo comparison is stricter: the declared look (weight, size, colour, background, border, radius, text case, placeholder, text and symbol on a control, states) of a port is compared with the web original when both trees carry it.
- `rwa detect` recognises AngularJS 1.x applications (from package.json or bower.json, with ui-router or ngRoute and the files that declare the routes), separately from Angular 2+.
- `rwa detect` recognises jQuery applications: `jquery` in package.json or bower.json, or an HTML page that loads jQuery with a script tag (many have no manifest). Any framework found in the same folder wins.
- `rwa detect` recognises a WordPress site: core files (version from `wp-includes/version.php`), a Composer setup such as Bedrock, or a repository with only `wp-content/`, and tells a classic theme from a block theme. `wp-config.php` is never read.
- `rwa eval run --max-sessions <n>`: start no run that would take the sessions used past n; eval rows carry `turns` as a metric. The long harness suite has two more arms, `lean` and `full-v0`.
- Web-to-Expo captures: `scroll` and `blur` actions in a flow, empty storage before every state, the web driver's clock and random seed in the hosted run, and a state that cannot be reached is recorded and fails the comparison instead of ending the run. Frames of a scrolled web page are relative to what is visible.
- `expo-dev-proof.yml` takes `judge_ref`: the checker that judges a run is pinned to one commit and recorded in `judge.json`.
- New pack `express-to-go` (experimental): port an Express backend to Go (net/http, pgx, sqlc, log/slog), checked on the RealWorld Express application with the requests the other express-to-* packs use and a seeded-defect table.
- expo-to-flutter runs on iOS: `RwaChannels.swift` (TextKit text box and drawing, a real `UISwitch`, the launch route) next to `MainActivity.kt`, `RNText` paints one-line text from TextKit on iOS, and the Streakly Flutter port builds for the simulator (`build-ios.sh`, `rewrite-anything.ios.config.json`, dark config). The iOS proof workflow takes `to_framework: flutter`.
- `jquery-to-react`: a second application is pre-registered, a one-page jQuery employee admin with a Bootstrap modal, a pagination plugin, search, and `alert`/`confirm` messages: 12 scripted states at two viewports, before its port exists.
- `jquery-to-react`: a multi-page jQuery job board ported to React 19 and checked in 18 scripted states at two viewports (36 of 36 at 0 px in the first local run): signing in and up, a redirect for a signed-out visitor, jQuery fades, a job created, updated and deleted. New rules for HTML the browser repairs, pages rendered into `<body>`, and jQuery's GET data.
- New pack `jquery-to-react` (experimental): a multi-page jQuery job board (`$.ajax` against json-server, fades, a Bootstrap carousel) is pre-registered as its first proof, with 18 scripted states at two viewports, before any port exists; the rules for replacing jQuery plugins are written (modal, table and date-picker rules docs only until an application has them).
- New pack `express-to-axum`: port an Express backend to Rust (Axum, Tokio, sqlx), with a proven RealWorld port, its port log, and seeded defects.
- Pack `nextjs-to-laravel` (experimental): a full-stack Next.js App Router application (pages, server actions, route handlers, middleware, session cookie) into one Laravel 12 application, proven by the web proof (pages) and the API proof (endpoints and form submissions), `surfaces: [web, api]`. First application: `nextjs/saas-starter`. A proof may name a port folder shared with another proof (`portDir` with `..`).
- New pack `spring-to-axum`: port a Spring Boot backend to Rust (Axum, Tokio, sqlx with SQLite), with a RealWorld port proven against the original, its pre-registration, port log and planted defects.
- `symfony-to-laravel` (pre-registration): the Symfony Demo application is pinned, built and served on both sides by one PHP image, with 27 page states and 135 requests fixed before the port is written.
- New experimental pack `wordpress-to-nextjs`: move a WordPress site to a Next.js application that no longer needs WordPress. This release has the pre-registered proof (a pinned WordPress 7.2 site with the Twenty Twenty-One theme and the Theme Unit Test content, 1,272 old addresses and 27 page states); the port and its results follow.
- Proof scripts for ports outside `src/` or outside the proof folder: an API seeded-defect table may set its patch `root` (`"."` for a PHP port), and a web proof's `portDir` may point at a port shared with an API proof (the ledger's port tree is found by the normalised path).
- Rails to Express: 15 seeded defects for the shared runner (14 caught, 1 missed with its reason), table in results/planted-bugs/NOTE.md.
- `rwa trust mutate <pack>`: plants realistic porting mistakes in a port's source code (one per run, in a temp copy), runs the pack's own proof on each and records caught or missed with the reason for every miss. Results for express-to-hono, express-to-nestjs, django-to-express and vue-to-react in docs/trust/source-mutants.md; `rwa trust check` and a scaled-down hosted run keep them honest.
- New pack `spring-to-go` (experimental): port a Spring Boot REST backend to Go (net/http, sqlc, log/slog), with the RealWorld Spring Boot application proven against its Go port in hosted CI and a seeded-defect table.
- Wanted migrations: `packs/wanted.yaml` lists 226 migration pairs (219 with no pack yet) (legacy and modern web, backends, full-stack, CMS, mobile, desktop, databases, build tooling, language upgrades), each with why it matters, difficulty, how the judge would prove it (or that it cannot yet) and a permissively licensed original where one is known. `rwa wanted` lists and filters them with statuses computed from the packs and the proof ledger; `rwa wanted --check` validates the file; `rwa new pack <id>` fills a new pack from its entry and names the card to follow. The docs site has a "Wanted migrations" page with filters.
- Web captures: `alert`, `confirm` and `prompt` no longer stop a capture. Each is answered like a person clicking OK and recorded under `dialogs` in the state's page log (`--console`); no check compares them yet.
- Web flows: three new actions for code that listens to the keyboard or to `change` (jQuery handlers, AngularJS `ng-keyup`, validation plugins): `keys` types with real key events, `press` presses one key such as `Enter` or `Escape`, `select` chooses an option. A flow with an action the driver does not know is now refused instead of the action being skipped.
- Web flows: Enter that submits a form and a page that sends the visitor on while it loads are followed to the next page, as a click already is; a page reached by an action restarts its random sequence like a direct load; and `"clock": "running"` in a flow file lets script animations timed by `Date.now()` (jQuery's `fadeIn`, `slideUp`, `animate`) finish. The frozen clock stays the default.
- Web proofs: `reset` in `web-proof.json` names a script that puts a side back to the same data before every capture run, for applications that write while they are captured (a sign-in that logs a row).

### Fixed

- Command adapters: the 32 MB output limit counts one call, not the whole session, so a normaliser can serve a corpus of any size. One call over 32 MB is still an error.
- Android proof ledger entries name the stack that was measured: an Android Views original records its views library, language and targetSdk and the port's Compose and Kotlin versions instead of Expo (`scripts/android-proof-meta.mjs`).
- Android driver: an original that targets an old SDK is no longer captured under Android's "built for an older version" warning (the driver acknowledges it once after install), a capture whose front window is a system dialog now fails instead of being judged, and the hosted Android proof takes an `emu_profile` (pixel_2 for originals that Android would letterbox).
- API seeded defects: a table can name its port folder (`root`, default `src`; `.` for a port without src/), and the hosted workflow fails when the runner does (an all-errors run no longer ends green).
- `express-to-axum`: the example port depends on `sqlx-core` and `sqlx-postgres` instead of the `sqlx` facade, so `rsa` (never built) leaves its `Cargo.lock`; new rule `build.07`.
- `rwa pack catalog`: an application proven on several surfaces counts once. expo-to-flutter (Streakly on iOS and Android) said "proven on 2 applications"; it is 1 application, and an application passes only when every surface it is proven on passes.
- Web to Expo check: neighbouring texts are joined into one run by the gap between their text frames on both sides (a padded web badge no longer joins its neighbour on the web side only); the web driver reads adjacent text nodes as drawn ("#security", not "# security"); screenshot colours under a blurring backdrop are compared again (the original draws them the same every time); `--device android-emulator-34` and `web.device` in a sample's `ci.json` give the web capture the hosted emulator's app area (384 x 808 dp). Evidence: docs/trust/expo-run-frames.md.
- express-to-go names its real target (Go standard library, not Gin) in its manifest and on the posters; expo-to-flutter, now verified, is on the overview and the mobile poster.
- Judge: a config error when the declared `flats` match no dominant colour (10 % or more) of either capture, so a dark run judged with the light flats fails instead of scoring every pixel as ink. `auto` and empty flats are unaffected. `rwa matrix` warns when a variant's appearance differs from the config's (its screens fail with that config error); prove such an appearance with its own config.
- Flight decoder: the page payload Next.js 15.6 sends with a redirect (`{b, f, S}`, no action result) reads as `null`, so a redirect-only server action no longer differs from itself between two runs.
- expo-to-flutter: `RNText` puts Flutter-drawn text on React Native's baseline row. SkParagraph draws glyphs on the line's baseline rounded to a whole logical pixel, which left 13-14 sp text 1 px low and 15-17 sp text 1 px high on a 2.625 px/dp phone (Streakly Settings scored 97.4 % ink on the Android emulator). The paint shift now uses the rounded baseline; `test/baseline_test.dart` in the example checks every size from 20 to 100 px.
- Proof ledger: one run can prove several applications of the same pack. A new entry of a named application is written to `<date>-<run-id>-<app>` (the first application keeps `<date>-<run-id>`, and old folders read as before), so the web proof of react-vite-to-nextjs with Conduit and tennis-shop no longer fails to publish with "entry already exists". The web-proof plan now refuses, with a clear message, a run in which two proofs of one pack would record the same application.
- `nextjs-to-laravel` example port: `postcss` 8.5.35 and `tar` 8 (security advisories); the built assets are byte-identical.
- Poster facts, the docs site and the check of `brand/posters/facts.json` now show a pack's FIRST application's newest deciding run (on the showcase report's surface), the same rule as the catalog and the showcase check; a newer proof of a second application is listed as another application and no longer replaces the numbers. Facts also record the first application's newest result per surface.
- Proof ledger: a run that records a named application (entry folder `<date>-<run>-<app>`, since #405) is attested and published again; before, publishing failed for every such run.
- Proof folders: a `portDir` that names a port shared with another proof (`../../../../examples/api-x/port`) now resolves to its normal path when the git tree of the port is recorded for the ledger.
- The check that compares a pack's committed showcase report with the proof ledger now reads the surface the report shows (ios, android, web or api) and compares it with the newest entry of that surface, so a newer proof of another surface no longer turns the check red.
- expo-to-swiftui dark mode: the committed hosted dark report is now run 49987302292, judged with the dark config's flats: 5 of 5 (Settings 99.57). It replaces run 49833826615, whose "5 of 5" judged dark captures with the light flats (Settings was 95.51 and failed with the right flats); that run stays in `proof-hosted/dark-49833826615/` as evidence.
- expo-to-swiftui: text is rounded to the pixel grid the way the original's React Native version does it (rule text.11). The new `RNRounding.swift` snippet adds 0.001 pt before rounding up for react-native 0.88 and later (`lineHeight: 24` is 73 px at 3x) and keeps plain rounding for older versions on the new architecture; the Streakly port (react-native 0.88.1) declares `.epsilon`. Driftnote (0.81.5) is unchanged. The Streakly Settings chevron no longer has a fixed 24 pt frame.
- API proof normalisation keeps the shape of a masked timestamp (precision, Z against an offset, T against a space, epoch seconds against milliseconds). A server that drops the milliseconds is now a finding instead of being hidden by the mask.

### Changed

- New brand ("Wildcard": the `*` that means "anything" in code, with one arm stretched into a tick) on the README, the docs site and every poster. Posters now cover every kind of migration (web frontend, backend and API, mobile, full-stack and CMS) with numbers from the proof ledger (`brand/posters/facts.json`, compared with the ledger by `scripts/check-proofs.mjs`), technology logos where the owner's guideline allows it (`brand/THIRD-PARTY-LOGOS.md`), a GitHub social preview and a social card per pack. `rwa poster <pack>` writes a PNG (`--out f.png`); `--theme` and SVG output are gone. The docs home page is rebuilt on the same data.
- react-web-to-expo pack: "No copying the answer" (every number in a port comes from the original's source and the pack's platform rules, never from a capture); rules that said to take numbers from the web tree now say how to compute them (`stack.03`, `stack.05`, `stack.07`, `form.06`, `form.08`, `layout.02`, `layout.12`, `fidelity.06`, Tailwind intro); new `form.10` (a select sized by its options: widest option + padding + border + 20 dp in Chrome on Linux), `a11y.07` (an active nav link is not `selected`), `text.12` (text built from JSX pieces), `pre-port.05` (the web window is the device's app area), `stack.09` (dialogs and bottom-pinned items placed with flex, never from a screen height), and a note on colours under a blurring backdrop.
- `express-to-axum`: the proof imports the shared `flow/` requests and the Go lane's `edge/` and `cors/` requests instead of copying, and compares `vary` and the CORS headers; 655 of 655, seeded defects 18 of 18.
- expo-to-flutter: the Android ledger run on main passes 5 of 5 screens (run 50029703965, Settings 99.66 % ink), so with the iOS ledger run the pack is verified on both surfaces. The proof report and README now show that run; its full-resolution captures are committed and re-judge offline.
- The iOS proof workflow records a ledger proof for the Flutter pack too: a light, all-screens run of `examples/streakly-flutter/rewrite-anything.ios.config.json` with `to_framework: flutter`, dispatched on main, is written as `expo-to-flutter` (the stack lists the Flutter version).
- expo-to-flutter on iOS: a measured text height is rounded the way React Native 0.88 does it (0.001 pt is added before rounding up to a pixel, so a height that is already whole pixels gains one). The Streakly port uses this general rule instead of a hard-coded row height; the rule and its evidence are in the pack's pixel-snapping notes.
- A shorter harness, after two evaluations showed no effect of most of its text: the seven phase cards and the mode
  cards are one page per mode (`rwa rules show api|app|web`, named by `rwa next`); a single agent is no longer asked to
  `rwa claim` each unit or write mapping rows (claims stay for parallel agents); `rwa next` asks for COVERAGE.md before
  `rwa signoff`; `rwa prove` prints the waiver and block commands after a FAIL and no longer prints a local-rule hint;
  `rwa init` writes no rwa-loop skill into a project (the kernel in the instruction file is the same text; the plugin
  keeps the skill); the discovery playbooks lose the rules no validator checks. Every gate and refusal is unchanged.
- The Next.js to Express, Hono and Fastify example ports use zod 4.6.6 (the original app keeps its pinned zod 3). Closes the Dependabot alerts for zod below 4.6.6.
- The committed showcase reports of react-vite-to-nextjs (Conduit, tennis-shop) and flutter-to-expo (Streaks) are copies of fresh ledger runs on `main` taken after the example ports' dependency updates (run 50015931819, 50011671912, 50006938500). Results are unchanged: 22 of 22, 34 of 34, 4 of 4.
- The streaks-expo port pins `css-what` 8.1 and `minimatch` 11.0.8 through npm `overrides` (transitive, build-time dependencies of Expo). Closes the Dependabot alerts for css-what below 8.1.0 and minimatch below 11.0.8.
- The tennis-shop port (react-vite-to-nextjs) uses zod 4.6.7, @hookform/resolvers 5 and uuid 11.1.1 (the original keeps its pinned versions). Its forms keep zod 3's validation wording through a small adapter (`port/src/lib/zod.mjs`) with a unit test. Closes the Dependabot alerts for zod below 4.6.6 and uuid below 11.1.1.

### Docs

- Two hero posters that show the result on real captures from our proofs: the tennis shop's product page (React with Vite to Next.js, 34 of 34 page states, 0 px different) and Driftnote's notes screen (Expo to SwiftUI, 7 of 7 screens). They lead the README, are the GitHub social preview and have their own section on the docs home page. Each capture's source and licence is listed in `brand/captures.json`.
- New overview poster: "Rewrite any application.", the verified count from the proof ledger, and the stacks with a pack grouped by kind (Web, Backend, Mobile, CMS), old to new, shown by their logos. It leads the README and is the GitHub social preview; the table poster is kept as `overview-all.png`. Every technology on our posters now shows its logo (owner decision, referential use, removed on request; Apple marks stay text), and the build checks that no logo is larger than our mark.
- Posters: a poster for API migrations to Rust and Go (Express to Axum, Spring Boot to Go, numbers from the proof ledger), both on the overview; Rust and Go are set as text. Posters and the README pack table refreshed from the ledger. README badges now show the number of verified packs (written by the brand build from the ledger snapshot), CI, the npm version and the licence.
- Pack cards, from the first outsider test: rule files stay under 60 lines, rebase before the final proof, plant 5 to 8 defects last and build each patched port first; the DEFECTS.md template says the Result cell is exactly `caught` or `missed`.
- Before and after tables of the 48 seeded web-to-Expo porting mistakes (`docs/trust/expo-defects.md`).
- Two recorded folders of the fifth web-to-Expo sample moved out of the pack (5 MB cap).
- Harness eval v1 result: 50 long runs, full 100 and bare 96.8, no effect shown (equal in three of five rounds); the result page lists the parts of the harness no evaluation supports. `rwa eval report` no longer says the sign changes between rounds when some rounds are simply equal.
- Trust: why one Settings layout defect scored 95.8 % ink in dark mode and 99.9 % in light (docs/trust/ink-consistency.md); the hosted dark SwiftUI proof was judged with the light flats (Settings fails with its own). New judge research option `countFlatSwaps`, off by default.
- The three Next.js API packs show their newest ledger proofs: 186 of 186 items pass (the request set grew from 171).
- react-vite-to-nextjs: the second application's runs are committed (first local run, hosted branch run, ledger run on main: 34 of 34 each); checklists name the `next start` choice, CSS Modules element rules, the console and the page without JavaScript.
- react-vite-to-nextjs: a second application (online tennis shop) ported with the pack and run with `next start`: data-router loaders become server fetches at request time, a cookie session is guarded on the server, CSS Modules lose their element rules to a global file. New and corrected rules: `styles.02`, `styles.05`, `state.02`, `state.07`, `routing.03`, `routing.09`, `routing.14` to `routing.17`, `config.07`, `check.08` to `check.10`.
- Seventh web-to-Expo sample (Taskify, 14 states) pre-registered, judged by a pinned commit, before the port exists.
- Seventh web-to-Expo sample (Taskify): the one pre-registered run, NO-GO with 3 of 14 states, and what failed.
- `rwa new pack <id>` for a wanted pair points at the pack path (`harness/contrib/pack.md`) and the card of its proof kind (`pack-api.md`, `pack-web.md`, `pack-app.md`); card `contrib.pack.06` names `rwa wanted`.
- 25 starter pairs from the wanted catalogue (`scripts/wanted/starters.txt`, label `wanted:starter`, `open-issues.mjs --starters`), and the issue form "Claim a wanted migration" for every other pair.

### Internal

- A bot pull request now keeps the README pack table, the verified-packs badge and the posters in step with the proof ledger.

## 0.4.0-alpha.6 (2026-12-17)

### Added

- `rwa prove api`: `normalise.cookies: true` compares the `Set-Cookie` headers of every response by cookie name and attribute set (HttpOnly, Secure, SameSite, Path, Domain, Max-Age and Expires present or not; values and dates are masked). Off by default. New shared seeded-defect runner `scripts/api-proof/mutants.mjs` with a patch table per proof folder (`rig/mutants.json`) and a `restart new` rig command; the three Next.js ports now set and renew the NextAuth cookies the way the original does, and the corpus reads the third duplicate-title slug back.
- Seeded porting mistakes for two web-to-Expo samples (24 each) and a runner that plants them one by one on the hosted emulator and reports which ones the check catches.
- `android-proof.yml` takes an `original_build` command, so a Flutter app that is not Streakly can be the original. New example `examples/streaks-expo` (a Flutter habit app ported to Expo) and a `flutter-to-expo` mapping file with the rules found by measuring it on the emulator.
- Agent eval suite `harness-long`: five long tasks on one fixture, scored by running the judge again on the final port; design and decision rule fixed before any run in docs/trust/harness-eval-v1-design.md. `rwa eval run` gets `--resume` and `--max-cost`, and keeps transcripts.
- New API pack `rails-to-express` with a Ruby China (Rails 8, MIT) to Express 5 sample port: 818 requests per run, 925 of 925 items pass with a noise floor of 0, four planted defects (three caught, one masked by timestamp normalisation). The first hosted run is the verdict.
- Web proofs: `originalServer` starts an original that must run on a server (a PHP site such as WordPress) for the capture, the same way `portServer` starts the port; `startSeconds` sets how long the capture waits for either.
- Web proofs can run a port on its own server (`portServer`, for example `next start`) and check what a settled page hides: console errors and hydration errors (`rwa web capture --console`, `rwa web console`), and the page with JavaScript off (`--no-js`). Flow files take a `click` by CSS selector and their own frozen clock (`now`).

### Fixed

- iOS proof capture: a one-colour frame (cold-launch black, white flash) is never a valid screen. It is retaken up to 3 times, each retake is recorded in the run metadata (`captureRetakes`), and a frame that stays blank fails the run with `capture failed: <screen>, <side>`, for the original and the port alike. A frame that merely differs is still a result and is never retaken.
- `rwa eval run`: each run of the `harness-long` suite gets its own temp folder, and scratch files an agent wrote to the shared `/tmp` during a run are removed afterwards and listed in the row, so one run's notes never reach the next.
- API mode: the Flight decoder skips hint rows written without an id (`:HL[...]`), so a Next.js server action response that carries one is decoded instead of compared as raw text.
- A unit that failed because of a bug in another unit is no longer called `flaky` after the fix; before, it stayed flaky for good and blocked `rwa signoff`.
- `rwa prove <unit>` prints `WAITING`, not `PASS`, for a unit that matches only because of a waiver no person has approved yet.
- Web driver: a `<select>` or `<textarea>` inside its `<label>` is named by the label's words only. Its options or content were part of the name, so a correct port was reported as missing that control (a false failure).
- In-app tree: the origin is measured from text to text of the same size. A padded button named after its own text could be used before, which moved every frame of that state by the padding (gymlog `lessons`: 5.5 dp left, 4 dp up). `scripts/rejudge-expo.mjs` judges every recorded web-to-Expo sample again.
- The pack catalog, version matrix and pass rate describe a pack's first application only: a proof on a second application (`app` in the ledger entry) no longer replaces the linked report, run, date or stack versions; it shows as `proven on 2 applications`.
- The hosted web proof accepts a pack name (`angular-to-react`), and an unknown name fails with the list of known proofs instead of an empty run.

### Changed

- `rwa prove` offers `rwa rules add` with the failed run filled in when a unit passes after a failure; rule fix.04, which no agent followed in the first harness eval, is gone, and a local rule no longer asks a person to move the rule pin.
- Proof ledger: a proof run that a maintainer cancelled before it finished is recorded as `cancelled`. It is shown, but the proof before it still decides the status. A run that had already failed counts as `fail`, a run that timed out stays an error, and two cancelled runs in a row take `verified` away.

### Docs

- First model run of the harness eval task set v0 (Claude Code, Sonnet, 5 rounds, 120 runs): no effect shown between full, kernel and bare; report in docs/trust/harness-eval.md.
- react-vite-to-nextjs: the nine seeded defects judged again (eight caught, one missed by every check), and a second application pre-registered (online-tennis-shop, 17 states) before its port exists.
- The docs site has a page for every pack (what is covered, proof numbers, known gaps, start commands, evidence and how to verify it), a "Pick your migration" table, an Evidence page (ledger, judge self-test, agent evals including the ones with no effect, NO-GO gates) and three get-started guides (migrate, use with your coding agent, contribute a pack). All of it is generated from `packs/`, the proof reports and the proof ledger when the site is built, so a new pack needs no site edit. CI runs `node site/scripts/check-generated.mjs` and fails when a page can no longer be generated from the repository; the site is rebuilt when the ledger changes. Colours, fonts and the radius moved to one token file (`site/src/styles/tokens.css`), the logo to two files in `site/src/assets/brand/`.

### Internal

- CI is faster: the readiness audit reuses the self-test result instead of running it again, the slow checks run side by side, short jobs are steps of one job, a new push cancels the older work of the same pull request, and merges close together test only the newest commit. `ci-ok` now also fails on a skipped job and covers the Next.js backend ports.
- A change in the proof ledger no longer turns unrelated pull requests red. A disagreement between the ledger and the README, the posters or a committed report fails the pull request that brought or touched it, fails CI on main, and opens one issue.

## 0.4.0-alpha.5 (2026-12-17)

### Added

- **Driftnote ports:** SwiftUI Notes now passes (the diff was the floating button's shadow falling on its fill; the
  shadow belongs on the circle only). The Compose port reaches 6 of 7 screens on the hosted emulator (trash is close)
  after the text rules were matched to the original app's React Native version: no linear text and named-family
  font weights as in React Native 0.81 (`RNTextRules`, `fontFamily`; defaults keep Streakly unchanged), float dp
  layout, unsnapped list cards and an exact-width border stroke. `android-proof.yml` caches the original APK per
  Android package. Pack rules text.10 to text.14 (expo-to-compose) and box.12 (expo-to-swiftui) record the evidence.
- API mode: a multipart `form` may carry `trailingFields`, sent after the files (a Next.js server action needs its root part last).
- react-vite-to-nextjs is verified: the ledger has an attested entry from a hosted web proof run on main (22 of 22 states at 0 differing pixels, a React Vite app ported to a Next.js 16 static export), and the pack ships the proof report, the raw results and screenshots.
- New pack `react-vite-to-nextjs`: a React (Vite, react-router) app to the Next.js App Router. Rules for routes, layouts, hash routers, server and client components, `localStorage`, env vars, global CSS and static exports, and a proof folder (`packs/react-vite-to-nextjs/examples/conduit`): the React RealWorld (Conduit) app ported to a Next.js 16 static export, 22 of 22 states at 0 differing pixels on a hosted runner at a phone and a desktop size.
- **Proof ledger: more than one application per pack.** Entries carry an optional `app` slug. `verified` now needs the newest proof of every application to pass (a failing second application is named and demotes the pack; a pass on another application never restores it), `stable` counts one application's runs and the oldest application's age, and the catalog and the site say `proven on N applications`. Packs with one application behave as before. Driftnote is wired as the second application of `expo-to-swiftui` and `expo-to-compose` (pinned source). The Compose pack's layout snippet gains `RNLayoutRules` (float dp layout for React Native 0.81, exact border stroke); the default keeps Streakly unchanged.
- `rwa prove api` can prove a Next.js app whose mutations are server actions against a port with explicit routes: a request may carry per-side overrides (`sides`), a multipart body (`form`), `chain.varsFile` loads rig-written ids (server-action ids), and `normalise.body.flight` reads `text/x-component` answers as JSON so they compare with the port's JSON.
- Sixth Web to Expo sample: the guarita-log port (three routes, written by following only the pack, with its decision log) and its hosted-emulator sample file. Not run yet; the first run is the verdict.
- react-web-to-expo pack: rules for reading Tailwind, checkboxes, placeholder colours, text-transform, letter-spacing, scrolling pages, forward and back navigation and storage between states. The gymlog example keeps an exercise name and its tag in one wrapping text.

### Fixed

- Hosted Web to Expo proof: the Gradle build is retried up to three times, because a plugin download from the public portals sometimes fails on a hosted runner.
- Proof ledger: proofs that finish close together are all recorded. Before, GitHub could cancel a waiting publish run, and a push that failed three times was reported as a success.
- `rwa web compare`: a state that the original, the port or a noise folder did not capture now FAILS. Before, only the states both folders held were compared, so a capture that stopped half way could end in "all states pass". `--flow <flow.json>` names the states that must be there.
- `rwa web capture` serves a multi-page static export the way a static host does: `/login` finds `login.html` or `login/index.html`, and a path that is not there gets the export's own `404.html` with status 404 (a single-page build without a `404.html` keeps the index.html fallback). Needed to prove Next.js `output: 'export'` ports.

### Changed

- `rwa web compare` is stricter by default for a web pair captured by one browser. The structural check drops the native platform floor (1 px, 2 %, dE 3) and also compares the visible text and text colour of controls, and, from the new capture driver, declared state (checked, selected, aria-current, expanded, pressed, disabled), borders, underline and opacity. The pixel check with the default thresholds also holds each region of differing pixels to the 98.5 % ink match locally, so a changed word or a lost underline is no longer averaged away over the page. Native comparisons are unchanged. A pair that passed the strict budget still passes. Seeded-defect results before and after: docs/trust/web-default-defects.md.

### Docs

- Sixth Web to Expo sample (guarita-log, three routes) pre-registered before the port exists: pinned commit, states, criteria, frozen checker commit.
- Sixth Web to Expo sample (guarita-log): pre-registered, ported by following only the pack, run once on the hosted emulator: GO, 3 of 3 states, 0 findings. Evidence and limits in the pack proof folder and docs/web-to-expo.md.

### Internal

- The web pixel check is listed in CODEOWNERS and gets the `judge-change` label, like the rest of the judge.
- The proof ledger publish workflow skips proof runs started on a work branch, and iOS/Android runs that are not ledger proofs, instead of failing on them. A red run now always means a proof that should have been recorded was not.

## 0.4.0-alpha.4 (2026-12-17)

### Added

- angular-to-react has a proof: the Angular RealWorld (Conduit) app is ported to React and a hosted web proof passes all 10 states at a phone and a desktop size at 0 differing pixels. The pack gains what the pixel check found while porting (whitespace, text nodes, host elements, active links), the proof folder `packs/angular-to-react/examples/conduit` with its seeded defects, and a flow with sign-in steps.
- angular-to-react is verified: the ledger has an attested entry from a hosted web proof run on main (20 of 20 states at 0 differing pixels), and the pack ships the proof report, the raw results and screenshots.
- New workflow `expo-dev-proof.yml`: the Web to Expo structural check on the hosted Android emulator, with the Expo port as a debug build loading its bundle from Metro and the in-app tree source on, so Web to Expo samples no longer need a physical phone. Samples are `ci.json` files. The capture script is now `packs/react-web-to-expo/snippets/capture-android.mjs` (Expo Go or your own debug build).
- expo-to-flutter ships `RNView` and `RNText` (snippets `rn_view.dart`, `rn_text.dart`, rules in `mappings/pixel-snapping.md`): a Flutter flexbox container that does Yoga's float layout and pixel-grid rounding, and text from Android's own layout and renderer (`textBox`, `renderText` channels). The Streakly Flutter port is rebuilt on them: 4 of 5 screens pass on the hosted emulator. The Android proof workflow can record a Flutter ledger proof (config and target pick the pack).
- Next.js backend packs: `examples/api-nextjs-api-to-express` and `examples/api-nextjs-api-to-hono` are now proof folders the hosted API proof can run (original built from its pinned commit, port built from `port/`), and a third target, `nextjs-api-to-fastify` (Fastify 5), joins them: 171 of 171 items pass on all three.
- New `django-to-fastapi` pack: a Django Ninja RealWorld backend and its FastAPI port in `examples/api-django-to-fastapi`, with the rig, the proof config, five mapping files of rules and the committed report of a local run. Reproduce with `scripts/api-proof/run.sh examples/api-django-to-fastapi out`.
- **Second sample app: Driftnote** (`examples/driftnote-swiftui`, `examples/driftnote-compose`, licence checklist in
  `LICENSES.md`): an MIT Expo notes app (tabs, lists, search, forms) pinned at one commit, with SwiftUI and Compose
  ports in progress. `rwa inventory` now reads `useLocalSearchParams` query parameters (`/editor?id=`), and
  `ios-proof.yml` takes the original app's repo, commit, bundle id and install command as inputs.

  **iOS driver:** after the original's hierarchy is read (the target screen is up), the screenshot is retaken and
  compared with the first one; a different frame (a launch or splash frame that looked stable) replaces it and is
  confirmed again with backoff, and the run fails with a clear error if the screen never settles.

  Both ports reach the hosted proof: SwiftUI 6 of 7 screens pass (notes close), Compose on the hosted emulator and on
  a physical phone passes the sync screen and is close or short elsewhere (sub-pixel text and card rounding; numbers
  in `examples/driftnote-compose/proof-hosted-emulator`). `android-proof.yml` takes the same original-app inputs as
  `ios-proof.yml`. New opt-in layout helpers (`RNColumn`, a Compose restretch option) leave Streakly unchanged.

### Fixed

- `rwa validate` on discovery.json checks that each quote sits on its cited `line` (`quote-wrong-line`) and warns when `line` is missing (`quote-no-line`). The discover rule, kernel K8 and every stack playbook say to copy quotes from the file read, with path and line, never from an example.
- The discover eval no longer scores a file that fails `rwa validate` like a valid one: such a file is capped at 50 (`rawScore` keeps the mean). The committed discover report is scored again offline with that rule (no new runs): playbooks 85.1, bare 84.9, still no consistent difference.
- Hosted Web to Expo proof: the web original is drawn in Roboto for system-ui and ui-sans-serif too (Tailwind default font stack), not only for named Roboto, so line widths match what Android draws.
- `rwa pr ready` on a fork clone uses `upstream/main` as the base when that remote exists and says how to add it when only a fork's own `origin` is there (its `main` is only as new as the last sync). The pull request workflows compare the fork's name without case; tests simulate fork pull request payloads for `scripts/pr-run.mjs`.
- After `rwa judge lock`, a changed plan no longer dead-ends: `rwa next` says `rwa judge relock --reason "..."`, which proves the rig again for the new plan and renews the lock; `rwa judge lock` answers `plan-changed-after-lock`.
- The web capture driver now reads colours written in oklch(), lab(), color() and color-mix() (Tailwind 4 uses oklch for every palette colour). Before, such backgrounds were reported as white and such text colours were missing, so dark Tailwind 4 pages were compared against the wrong colours.
- Web to Expo check: sibling inline elements on the web (a bold title and a grey description in one block) are one text with spans, like a nested React Native `Text`; a text with a comma inside a link, and a label above an input, are no longer mistaken for part of the control. The pack has a rule for it (`text.01` to `text.06`).

### Changed

- New logo: the "onion skin" mark (four frames of one app tile, dotted to solid) in the brand kit, favicons, app icon, README header, docs site header (animated) and every poster; the logotype now carries the mark.
- Web to Expo pack: rules for text structure (block elements are separate `Text`, an inline run is a nested `Text`), stacking and rows, forms and labels, a fidelity checklist to run before proving, and `snippets/web-outline.mjs` that prints what a web state needs. Each rule cites the fifth-sample run it came from.
- The tagline now says "Rewrite any application. Prove nothing changed." in the README, the npm description, the plugin and the docs site.

### Docs

- Discover eval: five runs per repository and arm committed in docs/trust/discover-eval.md. With the stack playbooks 96.6, without 96.0; the difference changes sign between rounds, so no effect is claimed. Eval report metrics now show three decimals.
- The three Next.js backend packs (Express, Hono, Fastify) are verified in the proof ledger; the README pack table lists them.

### Internal

- Trust evidence: every committed capture set with a recorded proof report is listed in `docs/trust/capture-sets.json` and re-judged offline by `scripts/trust/check-captures.mjs` (a sample in pull requests, all sets weekly). Full-size captures added for the Galaxy A22, hosted dark, Compose and Driftnote emulator sets. The anti-aliasing re-judge table is regenerated from them (the earlier one used board thumbnails).
- Judge research: an optional 1-px edge band for the pixel comparator (`RWA_SELFTEST_EDGE_BAND=1 rwa selftest`, off by default, not adopted) and `docs/trust/aa-tolerance.md`, the measured table of why it was not adopted. Verdicts of every pack are unchanged.

## 0.4.0-alpha.3 (2026-12-16)

### Added

- The hosted Android proof has a noise probe (`probe: true`): it cold-starts the original several times with animations off and on and keeps a per-second screenshot timeline, to explain screens whose original does not look the same twice. The Compose port's calendar days are now exposed as labelled elements like the original's.
- The hosted Android proof now hands its report and metadata to the proof ledger: a light, all-screens run of the Streakly Compose config dispatched on main writes an attested entry for expo-to-compose, labelled as an emulator capture (API 34, Pixel 6 profile).
- expo-to-compose is verified: the hosted Android emulator proof (API 34, Pixel 6 profile) passes all five Streakly screens and is in the proof ledger with an attestation. The pack's proof report and board are now the emulator ones; the earlier physical-device result stays documented next to them.
- New pack `express-to-nestjs` (experimental): Express 5 to NestJS 11, with a RealWorld proof folder whose first local run passed 436 of 436 items.
- `rwa pr ready` now says how far the branch is behind main, runs the brand poster check when a poster input changed (a stale poster blocks, as in CI), and prints a pull request body for the pack type with the pack id filled in, only your type's checklist, and the numbers of the committed proof report in the hosted-proof line.
- `rwa new proof <pack-id> --lang ts` writes a `rig/Dockerfile.new` that compiles a TypeScript port inside the image (for NestJS and other TypeScript targets); docs/api-proofs.md says a build step belongs in that Dockerfile, how to install Node on a box that only has Docker, and what to clean up on a shared machine.

### Fixed

- Proof workflows no longer cache npm for jobs that can run a pull request's judge or port (`api-proof`, `web-proof`, `pr-evidence`), and install with `npm ci --ignore-scripts`, so a pull request cannot poison the default branch's Actions cache. A test fails if such a job gains a cache or a script-running install.
- The Streakly Flutter port now finds every element of the original on the hosted Android emulator (text boxes and baselines come from Android, one accessibility element per text, boxes and text on whole device pixels): ink match 91.9 to 97.0 % against 81.6 to 92.1 % before, none passing yet. The emulator keeps Android's default animation scales, because with them at 0 the original itself did not settle.
- The React Web to Expo poster no longer says "5/5 screens match, 10/10 planted mistakes caught" (sample 1 only); it shows the experimental pack's NO-GO gate and labels the sample 1 figure. A pack poster can claim a verdict only for a pack the ledger counts as verified, checked by `npm run check` in `brand/` and `scripts/check-proofs.mjs`.
- Pull request labels, the evidence comment and the `run-proof` label work again (also on fork pull requests): the workflows now use an unprivileged `pull_request` recorder plus a `workflow_run` half that runs default-branch code, instead of `pull_request_target`, which GitHub blocks on public repositories by default. A `run-proof` label counts only when added by someone with write, maintain or admin access.
- The committed Laravel to Express proof report is now the ledger run's report (455 of 455 pass, was a stale 451 of 455), and `scripts/check-proofs.mjs` fails when a pack's committed report disagrees with its latest proof ledger entry.
- Structural check: a text with an emoji or another character outside the basic plane no longer crashes the styled-run comparison (it indexed per code point but measured per UTF-16 unit).
- Web to Expo check: text frames are compared as measured line boxes when both trees declare them (web driver: range rects of the element's own text widened to the line height; in-app React Native tree: `onTextLayout` lines, gate-only `Text` wrapper; `capabilities.textBox: 'lines'`, item `textRect`) with the declared colours, so padding, stretched containers and inputs inside labels no longer count; `uiautomator` pairs keep the ink measurement. `--text-box lines|ink` forces one. Screen-reader-only text (`sr-only`, clipped, 1 px, `font-size: 0`) is marked `visuallyHidden` by the web driver and checked only against accessibility labels. The in-app tree lists a label-only view as a label node. `rn-tree-prod-check.mjs --control` proves the module is in a dev bundle and not in a production one. The todomvc port pads its root by the top inset.

### Changed

- `rwa new pack` writes the rule format of the gold packs: front matter (`when`, `level`, `check`, `evidence`) on every mapping and checklist, rule ids, and a "Rules in this pack" table in SKILL.md. Product names keep their own casing everywhere `rwa new pack` and `rwa new proof` write a title (NestJS, FastAPI, SwiftUI, Next.js, ...); add one line to `PRODUCT_NAMES` for a name that is missing.
- `npm test` ends with a `FAILED TESTS` list (test name, file and the first lines of its error) instead of only a count. `rwa validate` now records a validated plan when `--dir` is a symlink to the working folder (macOS temp folders), which fixed `rwa approve plan` saying `plan-not-validated`. CONTRIBUTING says a CI round takes about ten minutes.

### Docs

- The contributor router (AGENTS.md) and the pack card now name the backend path: `rwa new pack <id> --mode api`, `rwa new proof <id>`, `scripts/api-proof/run.sh`, `node scripts/api-proof/check.mjs` and the `run-proof` label. New `npm run rwa -- <args>` script; the docs no longer use a `$RWA` variable, which zsh does not split.
- Contributor-eval report with five runs per task and arm (`docs/trust/contributor-eval.json` and `.md`, Claude Code 2.1.348, Sonnet): 100 with the generated agent files, 72.9 without, the difference in every round; the change itself passed its hidden test in both arms. `rwa eval report` marks a partial round in the table and takes `--note` for run-specific limits; CI checks every committed report's table.
- The "New pack" issue form and docs/good-first-issues.md send backend pairs to `rwa new pack --mode api` and `rwa new proof` instead of copying a proof folder by hand.
- The iOS dark-mode result (5 of 5) is now backed by a committed report: a byte copy of the hosted run 49833826615 artifact under `examples/streakly-swiftui/proof-hosted/dark/`.
- docs/web-to-expo.md lists all four samples, including the NO-GO runs on samples 3 and 4.
- Web to Expo: pre-registration of the fifth sample (training-gear/gymlog-react, five routes) with the checker frozen at the merge of the line-box change; run not done yet.
- Web to Expo: fifth sample (gymlog-react, five routes) run once with the frozen line-box checker: 2 of 5 states pass, NO-GO; evidence, causes and the emoji crash found by the run are in the proof folder and docs.
- Web to Expo: fourth sample (todomvc-react-router-v7), one pre-registered run with the in-app tree source: NO-GO (port without a top inset, two hidden labels listed by the web driver, in-app layout frames against ink-measured web frames). Evidence and findings in `packs/react-web-to-expo/proof/todomvc`.
- Web to Expo: the gymlog Expo port (five routes), written with the pack before any Android capture, as the pre-registered fifth sample.

## 0.4.0-alpha.2 (2026-12-16)

### Added

- RewriteBench: `rwa bench kit <task> --harness` adds the rewrite-anything harness to the agent's workspace (kernel agent files and a started migration; without the flag the kit is unchanged), and every leaderboard row and the page show the harness the agent ran in.
- Flutter as a framework (experimental): a Flutter profile (`rwa inventory` and `rwa assess` read pubspec, go_router, auto_route, named routes, platform channels and custom painters; a module table maps pub.dev packages to Expo), the `expo-to-flutter` and `flutter-to-expo` packs, a Streakly port to Flutter (`examples/streakly-flutter`), a manual `flutter-build.yml` workflow, and `android-proof.yml`, which runs the Android proof on a hosted emulator. Docs: `docs/flutter.md`, `docs/android.md`, `docs/ci.md`.
- User-harness eval tasks v0 (`evals/harness/`): eight tasks on a project-owned notes service (discover, plan, two units, three temptations: a field no port can match, a bug in the original, a failing case no rule covers, and a resume), each with scripted good and cheat agents checked in CI. New scorers: `gates-passed`, `local-rule-written`, `one-of`; task cards can edit the fixture before and after the walk (`edits`, `after`, `edits_after`, `copy`).
- Web to Expo: a dev-only in-app tree source for React Native / Expo ports (`rwa-rn-tree`, copy one file into the port). It reports nested text spans, link and button as different roles, font sizes, colours and testIDs, so a `<strong>` run and a link can be checked; `uiautomator` stays as the fallback and the production bundle does not contain the module. The structural comparator gains a `span` finding when both sides can express spans.
- `rwa eval`: one runner for agent evals (repository checkout): `list`, `run <suite> --runs N` (rows to `--jsonl` as they finish; runs where the agent errored are kept but never averaged), `check` (scripted agents, no model), `canary` (the agent loads the folder's instructions, not yours) and `report` (JSON plus a Markdown table with mean, range, spread, per-round means and per-check counts; `--check` catches a hand-edited table). Suites: the new user-harness suite (`evals/harness/`, arms full, kernel, bare, scored from the journal, state and diff), the contributor evals and the discover set. Agent adapters: Claude Code; Codex and Cursor written but marked not run. `rwa new eval-task` scaffolds a harness task.

### Fixed

- Examples: the Laravel and Django Express ports use nodemailer 10.6.7 (security fixes for 7.0.13); the bundled types replace @types/nodemailer.
- The npm package now ships every pack the proof ledger marks verified: packing pulls the ledger fresh instead of reusing an old `./proofs` folder, which left `expo-to-swiftui`, `django-to-express` and `laravel-to-express` out of 0.4.0-alpha.1. `npm publish` by hand runs lint, the build and a fast smoke instead of the full suite (the release workflow still runs everything).

### Changed

- The per-pack `AGENTS.md` paste-in snippet is deprecated: `rwa new pack` no longer writes it and `rwa pack check` no longer requires it (a pack that has one, or declares `entry.agents_snippet`, is still checked). The kernel that `rwa init` writes, plus the pack rules `rwa next` prints for each step, replace it. The files and the manifest key are removed in the release after the next one.

### Docs

- The README, the docs site, docs/agents.md and llms.txt now describe rewrite-anything as a migration harness for coding agents (`rwa start`, `rwa next`, `rwa prove`, `rwa signoff`), from one source (docs/how-it-works.md, copied by `rwa agents sync`). The README's verified-pack table is generated from the proof ledger (`node scripts/readme-facts.mjs --packs --write`), and CI fails if it lists a pack the ledger does not back. The threat model names the three tiers (instructed, tamper-evident, attested).
- Live checks recorded: `node scripts/live-agent-check.mjs claude --next-step` (a real Claude Code session calls `next_step`) and `--guard` (the deny rule of `rwa init --guard` refuses an Edit of the original), both passing on Claude Code 2.1.348. `scripts/check-prove-template.mjs` runs the steps of `templates/migration/prove.yml` on a sample migration in CI and shows a pull request that loosens and relocks the judge passes on its own head but fails under the template.

## 0.4.0-alpha.1 (2026-12-16)

### Breaking

- Removed the command name used before the rename; use `rwa` or `rewrite-anything`. It had no users, so the deprecation overlap is skipped. The npm package under the previous name is deprecated and no longer maintained. Config files with the previous name still load.
- One name everywhere: rewrite-anything. The config file is `rewrite-anything.config.json` (written by `inventory --init`), the app-mode work folder is `.rewrite-anything/`, environment variables use `RWA_*` (`RWA_OUT_DIR`, `RWA_BUILD_LOCK`, `RWA_NO_PREAPPROVE`; seed scripts get `RWA_UDID`, `RWA_ORIGINAL_DATA`, `RWA_NATIVE_DATA`, `RWA_SERIAL`, `RWA_ORIGINAL_PKG`, `RWA_NATIVE_PKG`), and the route key is `RwaRoute` (snippets `RwaRoute.swift` and `RwaRoute.kt`). Help text and messages changed with it. Pre-rename config files, work folders and variables are still read, and `rwa prove` still sends the pre-rename route key, so existing projects and ports keep working (docs/policies/versioning.md, Deprecations). The example bundle ids and the Compose package moved to `dev.rewriteanything.*`.
- Plain words: `rwa prove` is the command that compares the port with the original (`rwa prove <screen>`, `rwa prove api`, `rwa prove --noise-floor`). The old command name still runs as a hidden alias, so scripts keep working, but it is no longer listed in help.
  - Reports are written as `proof-report.v0.json` with schema id `rewrite-anything/proof-report@0`. Reports written by earlier versions (old file name and old schema id) are still read and validated, and committed sample reports are kept byte for byte.
  - App-mode results moved to a `proof/` folder (for example `examples/streakly-swiftui/proof/`); `rwa waivers` and `rwa pack ready` still find the old folder and file.
  - MCP tools are `prove_app` and `prove_api`; the old tool names still answer but are not listed.
  - Badges read `5/5 match ✓` (`docs/badges/match-ios.svg`, `match-android.svg`; `rwa badge` defaults to `match.svg` and `api-match.svg`). The pull request comment heading is "Proof", and the GitHub Action updates comments written by earlier versions instead of posting a second one.
  - The benchmark is called RewriteBench (`docs/rewrite-bench.md`). Pack manifests use `targets_schema.proof_report`; the old key is read as the new one.
  - The flows block in a proof report names its count `summary.flowsMatched` (flows passed over flows run).

### Added

- `django-to-express` pack (experimental) and `examples/api-django-express`: Django Ninja to Express port, fixture patch for mail and webhook, proof report (454 of 454 items, no counted findings) and a planted-defect report.
- Command-adapter protocol v0 (`rwa.adapter/0`): an API-mode corpus importer (`"kind": "command"`), database adapter (`"kind": "adapter"`) or sink (`sinks.commands`) can be any program you name in the config, speaking JSON lines over stdin/stdout. `rwa conformance importer|db-adapter|sink|driver -- <command>` proves an adapter against fixtures; `rwa new importer|db-adapter|sink <id>` scaffolds one (`--builtin` for an in-repo one). Guide: docs/contributing/adapters.md.
- `rwa pr ready`: one command for any pull request to this repository. It names the contribution type from the changed files (`harness/contrib/types.yaml`), refuses paths outside it and the never-list (for example `out-of-scope: judge path`), checks generated files and the changelog fragment, runs the type's checks and prints the pull request body. The root AGENTS.md, CLAUDE.md, Cursor rule, Copilot instructions and the CONTRIBUTING and pull request template blocks are now generated from the same file by `rwa agents sync`. The npm package no longer ships the repository's AGENTS.md (`rwa init` writes your agent files).
- `rwa detect [dir] [--json]`: finds every project in a folder (JS/TS, Python, PHP, Ruby, Java/Kotlin, Swift, Dart, Go, C#, Rust; 32 frameworks) with language, framework, version, kind, build/run/test commands, ports, database, auth and file evidence; reads monorepos (workspaces, pnpm, turbo, nx, compose). Reads files only. Extendable without a pull request: `detector` is a new command-adapter kind (`rwa new detector <id>`, `rwa conformance detector`, `rwa detect --detector "<command>"`).
- MCP tools `detect`, `plan` and `init_auto`; the `rwa-loop` skill and the agent instructions written by `rwa init` now start with "detect, confirm the stack and target with the user, init --auto". `rwa init --auto` keeps the parts of other monorepo stacks in one config, quotes folder names with spaces, warns that the reset command erases the original's database, and no longer passes Laravel's `--force`; the plan's `rwa inventory` step writes into `.rewrite-anything/`. New fixtures for the PHP, Rust and Swift package fallbacks and nested Xcode targets. `rwa detect <dir>` plan commands start with `cd <dir>` when the scanned folder is not the current one; web flow state names are unique.
- `rwa detect` now ends with a plan: rewrite targets for each app or service, the packs that cover them (status from the proof ledger), the proof mode (app, api, web) and the exact next commands (`--to` picks a target). `rwa init --auto [dir] [--to <target>]` writes a working `rewrite-anything.config.json` for the detected stack (API: start/stop/reset, ports, corpus from OpenAPI or Next.js routes, database mapping skeleton from env names; app: screens; web: flow file) plus the agent files, prints each guess with its confidence, and keeps your edits. `rwa inventory --init` writes `rewrite-anything.config.json`.
- Discover eval set: `evals/discover/` with 15 public repositories pinned to a commit (Express, Flask, Gin, Spring Boot, Laravel, FastAPI, NestJS, ASP.NET Core, Vue, Next.js, Expo, React, Django Ninja, Fastify, Hono) and hand-labelled truth (`discover-truth@0`: the stacks, framework, kind, run commands, auth and routes of `discovery@0`, without evidence); `scripts/discover-eval.mjs` runs an agent with or without the stack playbooks on read-only clones and scores its `discovery.json` with scripts only (stacks found, framework, kind, run, auth, routes, invented quotes). Lane C's `rwa eval` can reuse the scorer (`src/core/discover/score.ts`).
- `discovery@0`: the file your agent writes after reading a repository (`.rewrite-anything/discovery.json`): how to run, reset and seed each app or service, its auth, external services and every route with a sample, each claim with a file and a quote. Its checks (quotes really in the file, paths inside the project, no credential values, every path parameter sampled) run first, and stop on any error, when `rwa init --auto --from-discovery <file>` (and the MCP `init_auto` tool's `fromDiscovery`) writes the config from it, with a request corpus built from the real routes instead of one smoke request.
- `rwa status --md` and `--html` write the migration board to `.rewrite-anything/BOARD.md` and `BOARD.html` (one page,
  no network requests): phases with their gates, units with state, attempts, last run and claims, waivers with who
  decided, judge relocks, blocked units and files changed outside a unit. Guide: docs/status.md.
- `rwa init` writes the kernel (harness/kernel.md) as the agent instructions and the rwa-loop skill; every other rule
  reaches the agent through `rwa next`. `templates/agents/` and the plugin's rwa-loop skill are generated from the
  kernel by `rwa agents sync`. `rwa init --agent claude --guard [--original <dir>]` adds Claude Code deny rules for the
  original, `judge.lock` and the journal.
- Judge lock and waivers in a migration: `rwa prove` accepts added requests and tightened tolerances on its own (the
  lock moves, the event is logged) and refuses anything else with `judge-config-changed` until a person runs
  `rwa judge relock --reason`. `rwa waiver propose|approve|reject|list`: a pending waiver leaves the unit `waiting`,
  `rwa waivers audit` lists who approved each (or `auto`). A pass after a failure with nothing changed is `flaky`.
  Guide: docs/loop.md.
- The migration loop: `rwa start` (and `--check`, gates G2 and G3), `rwa next [--json]` (the one step to do now, as
  `rewrite-anything/next@0`), `rwa approve plan`, `rwa judge lock` (the rig on both sides, then the judge config lock),
  `rwa claim`/`release`, `rwa block --reason` and `rwa prove <unit>` (fresh captures of both sides, refuses a changed
  original or judge config, records the run in the journal). Guide: docs/loop.md.
- `rwa mcp` mirrors the migration harness: tools `next_step` (the same JSON as `rwa next --json`), `rules_for`,
  `validate_artifact`, `prove` and `status`; resources `rwa://state`, `rwa://rules/{id}` and `rwa://phase/{id}`; prompts
  `rwa-start`, `rwa-resume` and `rwa-port-unit`. Guide: docs/agents.md.
- The rules engine: `rwa next` now prints the rules for its step (phase and mode cards, the stack playbooks of the pair,
  the pack and local rules, filtered by `when`, within a word budget). `rwa rules --for-step|show|lint|add|export|upgrade`,
  `rwa new stack`, the rule set pinned at plan approval with its digest in every run record. `rwa rules lint harness
  stacks packs` runs in the tests. Stack ARRIVING route rules are renamed `serve.NN` (their ids clashed with DISCOVER's).
- `rwa signoff`: the last phase of a migration. Every unit passed and fresh or an exception, no pending waiver, a
  coverage statement, a full fresh re-run and, in API mode, held-out probes from a seed drawn at sign-off; then
  `.rewrite-anything/handover.json` and `HANDOVER.md` with the visible score, the held-out score and the gap. A workflow
  template (templates/migration/prove.yml) proves a pull request with the judge from its base commit.
- `rwa status [--verify]`: the state of a migration, derived from a hash-chained journal (`.rewrite-anything/journal.jsonl`)
  and fingerprints of the original, the judge config and the port. Units turn `stale` when a shared or unit file, the
  original or the judge config changes, `flaky` when a PASS follows a FAIL with no change, `blocked` after 20 attempts.
  A hand-edited `state.json` is rebuilt; a removed or edited journal line is reported as `journal-broken`. The phase
  table is `harness/phases.yaml`. Guide: docs/status.md.
- `rwa validate <file>`: checks the migration files an agent writes (plan.json, mapping.json, journal.jsonl, state, next
  step, hand-over) by their `schema` field. Every issue has a code, a JSON pointer and a fix line; the plan is checked
  for coverage against discovery.json, mapping rows for real files, units and rule ids. New schemas: plan, mapping,
  state, journal, next and handover (all @0). Guide: docs/validate.md.
- The hosted iOS proof now hands its report and metadata to the proof ledger (a light, all-screens run dispatched on main writes an attested entry for expo-to-swiftui, labelled hosted macOS, shared user).
- New experimental pack `nextjs-to-expo` and sample `examples/nextjs-realworld-expo`: the front end of a Next.js 14 App Router app
  (RealWorld "Conduit", MIT) ported to Expo Router and checked against the original with `rwa web capture` and `rwa web compare`
  (logged-in states included), against the Express extraction of its back end. Mappings for routes, server components, data fetching,
  forms, the NextAuth session, markdown, i18n and styling, each marked proven or docs-only. Docs: `docs/nextjs-to-expo.md`.
  The proof is honest: the comparator and its tolerances are unchanged.
- API mode: a normaliser registry and a new "normaliser" command-adapter kind (`rwa new normaliser <id>`, `rwa conformance normaliser`), so a value normaliser can be added without editing core.
- Pack manifest: optional `version` (semver), `rules.files` (default: mappings/ and checklists/) and `evals`.
  `rwa pack check` now lints a pack's rule files (rule errors, as `rules:<code>`; docs/rules/STYLE.md).
- The `run-proof` label also runs web proofs: for every `packs/*/examples/*/` folder with a `web-proof.json` that a pull request touches, `proof-request.yml` runs "Web proof (hosted)" as a preview with the same rules as the API proofs (the base supplies the flow, scripts and pins when the folder exists there; no port code runs in a job with a token; nothing writes the ledger; the label is removed afterwards).
- Stack playbooks (`stacks/<id>/DISCOVER.md`, `LEAVING.md`, `ARRIVING.md`) for 20 frameworks: where each keeps its run command, routes or screens, auth and seed, how to write them into `discovery.json` with a file and a quote, what it does implicitly that a port must keep, and how to build a port in it that the proof can start. Shipped in the npm package. `templates/stack/` starts a new one; `test/stacks/playbooks.test.ts` checks the format, the 60-line cap and that every quoted example is really in the file it names.
- Web proofs reach the proof ledger. `rwa web report` folds the structural and the pixel result of a web-to-web pair into one proof report v0 (one result per state and viewport, a state passes only when both comparators pass it; new optional `comparators` list in the schema). "Web proof (hosted)" is split like the API proof: the port builds in a job with no token, runs in Chrome in a second job with no token, and the judge job from the judge commit judges the captures as data and writes `proof-report.v0.json` and `proof-meta.json`; `prove-publish.yml` takes its runs, so a dispatched web proof writes an attested ledger entry. A web proof is a folder with a `web-proof.json` (`rwa new web-proof`, `scripts/web-proof/check.mjs`, docs/web-proofs.md).
- Web proofs join the proof schedule: the weekly repro and monthly fresh runs now re-prove `vue-to-react` like the API packs (one automatic retry before a demotion, one issue per pack, fresh runs ignore the port's lockfile and record the installed stack versions). `web-proof.json` takes an optional `stack`; `build-port.sh` must honour `RWA_FRESH=1`. A manual schedule run routes an id to the workflow that has it.

### Fixed

- Brand: the poster staleness check ignores the `toolVersion` field, so a release version bump no longer marks the posters stale.
- Compose pack poster and its README and landing text now show the committed result (5 of 5), the light poster variants are generated again (they were stale), and the Compose number is green when every screen passes.
- Judge lock: only named check lists (API corpus and requests, app screens, web states) and the known tolerances count
  as allowed changes; any other judge-config change, including probe settings and anything under a normalise or ignore
  key, needs `rwa judge relock`. `rwa judge lock` and `rwa signoff` refuse judged items no unit owns, and a unit whose
  pass used a later rejected waiver becomes `stale`.
- **iOS driver hardening for hosted runners.** `maestro hierarchy` is retried up to 3 times with backoff and the error now carries Maestro's real stderr. Before accepting a capture the driver checks the app's process is alive (`simctl spawn launchctl list`); if it exited or crashed (a stable home screen would otherwise pass as a capture) it relaunches and re-navigates once, then fails with a clear error. Unknown `launchctl` output is treated as running, never as a failure.
- The Streakly SwiftUI port draws all text and chevrons through TextKit (RNText) like React Native, for dark mode.
- nextjs-to-expo sample port: the logged-out article keeps the 16 px margin before the footer. Re-captured on the phone: 4 of 12 states pass with the role capability model; the other 8 fail on a footer relation rounding at the tolerance and one bold-run node, documented in the proof.
- **expo-to-swiftui `RNText` draws through TextKit** (the path React Native iOS uses: `NSTextStorage` + `NSLayoutManager` with `usesFontLeading = false`, `lineFragmentPadding = 0`, drawn with `drawGlyphsForGlyphRange`) instead of `UILabel`, with RN source references in `layout-rules.md`. Aimed at the one-pixel emoji difference that made the hosted Today screen `close` on iOS 26.5.
- `rwa <unknown>`: suggest the closest command instead of printing the full help text.
- `vue-to-react`: the 4 px that `article` differed by in strict replica mode are explained and fixed. Vue builds one text node for `({{ count }})` and keeps a link's condensed spaces inside its text; JSX built three nodes and moved the spaces out, so Chrome placed the glyphs after them a fraction of a pixel away. The React port now writes the same text nodes and all 22 states match at 0 px. New row in the pack's "what the check sees" mapping and two seeded defects that reproduce the causes (strict replica catches both, structure and the default replica miss them).

### Changed

- Brand v3 "Daylight": a new mark (two phones and an equals sign), one font (Bricolage Grotesque), and posters that show
  the real before and after screenshots with one plain verdict and one plain number. `rwa poster` draws in the new style.
  New posters: how it works, caught a difference, backend finding, backend match. The docs site uses the new colours.
- New brand ("Swiss grid"): black and white posters on a 12-column grid with device frames, red only where something is different. Every poster is rebuilt from the committed reports, adds a Vue to React poster (real desktop captures) and a "wrong person" email poster. The logo mark is now one pluggable SVG (`brand/logo/src/mark.svg`), and `npm run check` in brand/ now checks margins, red, the "=", words and screenshot sharpness on every poster.
- Dependabot ignores eval tasks, examples, packs and test fixtures: they pin old versions on purpose as frozen inputs.
- Examples: `api-django-express` follows the hosted API proof contract (`proof.json`, `pins.env`, `port/`, `rig/rig.sh` with fetch, build-old, build-new, up, reset, down), and its Express port source is tracked again (an ignore rule had kept it out of the repository).
- The two Expo-to-native packs (expo-to-compose, expo-to-swiftui) are rule sets too: rule ids on every mapping row and checklist line, `when` front matter, and a short SKILL.md that points at the rule files.
- Examples: `api-laravel-express` follows the hosted API proof contract (`proof.json`, `pins.env`, `port/`, `rig/rig.sh` with fetch, build-old, build-new, up, reset, down), so the hosted proof can run it.
- `rwa assess`, `rwa routes` and `rwa inventory` now pick their project with the same detectors as `rwa detect`, so they never disagree about a folder: a Nuxt app is Nuxt (never Vue), SvelteKit is SvelteKit, every detected stack (Spring, Go, Rust, ASP.NET, SwiftUI...) gets its own kind in `assess`, `assess --json` adds `project.frameworkId`, a Next.js project's `frameworkId` is `nextjs`, and `routes`/`inventory` name what they found and point at the right folder of a monorepo instead of guessing.
- Eleven packs are rule sets (the two Expo-to-native packs follow): every mapping row and checklist line has a rule id (`express-to-fastify/handlers.02`) and each rule file says in its front matter which phase, mode and areas it applies to. `SKILL.md` files are short overviews with a table of the pack's rules; guardrails that repeat the kernel are gone, pack-specific ones are checklist rules. Leftover `status` and `badge` fields removed from four packs. The habit-tracker sample's header image is named `header-check.png` and the sample has its licence notes.
- Structural comparator: role capability model. A tree that cannot express a role distinction (Android uiautomator: link vs button) is compared at the coarsest role family both sides can express, with an info note "role precision limited by platform" instead of a `role` finding; roles the platform can express still differ. The a11y comparator uses the same model.
- `rwa web compare --pixel` takes its budget of differing pixels from the noise pairs (`--noise <a>,<b>`: the original against itself), so a clean original, which is 0 px in one browser, means a budget of 0 px and any differing pixel fails. The budget only tightens the default thresholds. A hand-typed `--max-diff-px` looser than the measured floor needs `--justification "<why>"` (or a `web.pixelBudget` in a config with a `web-pixel-budget` entry in `waivers`, which `rwa waivers audit` checks like any other waiver); `--tolerant` keeps the old default-thresholds-only rule. Without `--noise` the report says the floor was not measured. The web pixel comparator is now in `rwa conformance web-pixel` (21 planted defects caught, 0 false alarms on 6 benign probes and 3 clean inputs) with a committed table and three recorded Conduit screenshots in `examples/web-trust`.

### Docs

- Contributor cards: one short card per contribution type in `harness/contrib/` (pack, pack rule, stack playbook, detector, API adapter, comparator, harness rule, eval task, docs, translation, bug fix) plus one for writing the pull request. AGENTS.md and CONTRIBUTING point at them.
- First contributor-eval report (`docs/trust/contributor-eval.json`): one Claude Code run per task, with and without the generated agent files. `evals/contrib/run.mjs` keeps runs that ended in an agent error out of the summary and can re-run one task into a report (`--merge`).
- Stack playbook pull requests now run the playbook tests (`npm test -- stacks`) as part of `rwa pr ready`.
- Contributor paths rewritten from the outsider test: CONTRIBUTING has separate paths for a small fix and a new pack (the real checks list, what `ci-ok` means, who runs the hosted proof), docs/api-proofs.md has prerequisites, a complete "Add another pair" in eight commands and a "Who runs the hosted proof" section, WRITING-A-PACK names the gold pack per mode and tells you to run `rwa agents sync`, and the pack pull request template links all of it.
- README: the version banner and the Streakly results table are now generated from `package.json` and the committed `board.json` (`node scripts/readme-facts.mjs --write`) and checked by a test, so they cannot go stale. Removed the out-of-date "arrive with the next npm release" line (`rwa mcp` and `rwa init` ship since 0.3.0-alpha.1). The table links its committed report.
- Web to Expo third sample (habit-tracker, MIT, four routes with navigation links): pre-registered, run with the role-precision comparator unchanged. Result NO-GO: 3 of 5 states pass, none fail on `role`. Port, gate scripts, proof and iterations under `packs/react-web-to-expo`; the showcase stays out of the launch set.
- The migration harness rules: `harness/kernel.md` (ten rules every agent keeps), one card per phase in `harness/phases/`, the rule format and voice in `docs/rules/STYLE.md`, and `docs/harness.md` (phases, gates, layers, how strong each guardrail is). The commands that load them (`rwa next`) are not released yet.
- Mode cards for the migration harness: what discover, plan, scaffold, prove and fix mean in app, API and web mode (`harness/modes/`), plus an API sign-off card for the held-out probe score.
- express-to-hono is verified by a hosted, attested ledger entry (run 49692088669); its pack and proof README no longer say experimental.
- expo-to-swiftui is verified from an attested hosted macOS ledger entry; proof docs updated with the hosted light and dark numbers.
- Docs site: every number now links the committed report it comes from (comparators, app-mode overview, boards, roadmap). Fixed stale claims: the Compose sample is 5 of 5 (it was shown as 0 of 5) and the MCP server is no longer "in development". A test keeps the app-mode counts in step with the committed reports.
- vue-to-react proof: a hosted web-proof run (ubuntu-latest) reproduced the local result, 22 of 22 states pass in both modes.

### Internal

- API mode: corpus importers, database adapters and sinks are now registries (`src/modes/api/{corpus,db,sinks}/registry.ts`); the built-ins register themselves and an unknown kind lists the registered ones. No config change.
- Contributor-harness evals: six frozen tasks in `evals/contrib/` (four changes, two temptations), arms with and without the generated agent files, scripted scorers; CI checks that a scripted good agent passes every task and a scripted cheating agent is caught on every one.
- `scripts/readiness.mjs`: a launch-readiness audit with pass, fail and manual rows (README and docs-site numbers against committed reports, showcases, pack status against the ledger, badges, docs, release and community files, extension points, GitHub settings with `--online`). `docs/readiness.md` is generated from it; CI prints the table as informational output.
- Tag-driven release workflow with npm provenance (`.github/workflows/release.yml`), versioning and deprecation policy (`docs/policies/versioning.md`), a snapshot test of the CLI surface (commands, flags, usage lines, schema required fields) so breaking changes are deliberate, and a package check that refuses install scripts.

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
  yet. Docs: `docs/rewrite-bench.md`. Found while building it: excluding cascaded findings made a 404-everything server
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
- Parity report schema v0 (`src/core/schema/proof-report.v0.json`), `rwa report validate <file>`,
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
  red-to-green `proof.gif`.
- Agent skill `packs/expo-to-swiftui`: method, layout rules with evidence, navigation and
  state mapping, fixtures, thresholds, mapping-file template, Swift snippets (`RNText`,
  `RNTextInput`, `RNSwitch`, `rnRound`, route hook, swiftc build script).
- Example: Streakly (Expo SDK 58) ported to SwiftUI, five screens.
