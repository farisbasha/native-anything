# Port log: nextjs-pages-to-app-router

Written while you port, not after. Each time the original surprised you, the pack was silent or wrong, or a proof run
found a difference, add one entry. Then turn the entries that will happen again into rules (card
`harness/contrib/pack/3-port.md`). `rwa pack done nextjs-pages-to-app-router` checks this file.

## What I read

- Before the port: every file under `pages/` of boxyhq/saas-starter-kit at `abc9b686`, `middleware.ts`, `next.config.js`,
  `next-i18next.config.js`, `lib/env.ts`, `lib/auth.ts`, `lib/svix.ts`, `lib/retraced.ts`, `lib/email/sendEmail.ts`,
  `hooks/useTeam.ts`, `components/layouts/`, `components/team/TeamTab.tsx`, `prisma/seed.ts`, `package.json`, `.env.example`,
  `docker-compose.yml`, `components/shared/shell/Brand.tsx`, `components/account/UploadAvatar.tsx`, `lib/permissions.ts`,
  `prisma/schema.prisma` and the method switches of the API routes the corpus calls; the Next.js guide "How to migrate from Pages to the App Router" (linked in `mappings/README.md`); this
  repository's `packs/nextjs-to-laravel`, `packs/nextjs-api-to-hono`, `packs/react-vite-to-nextjs`, `docs/web-proofs.md`,
  `docs/api-proofs.md`, `docs/api-mode.md`.

## Log

<!-- At least three entries. One line each is enough: what happened, the evidence (a file, a finding, a run), what you did. -->

- 1. Before the port: the original's seed (`prisma/seed.ts`) creates users with faker names and random passwords, so two runs
  never hold the same rows. The proof seeds both sides with its own SQL. Rule: `pre-port.04`.
- 2. Before the port: `lib/env.ts` turns features on when a variable is missing (`FEATURE_TEAM_WEBHOOK !== 'false'`) and payments on
  only when Stripe keys exist; `NEXT_PUBLIC_DARK_MODE` is read in the browser, so it is fixed at build time. Both sides get the same
  environment at build and at start. Rule: `pre-port.05`.
- 3. Before the port: the original runs Next.js 15.5.14 with React 18.3.1. The Next.js 15 upgrade guide says "The minimum versions of `react` and
  `react-dom` is now 19" (https://nextjs.org/docs/app/guides/upgrading/version-15), while `next@15.5.14`'s `peerDependencies` still accept `^18.2.0` (`npm view`), the range the
  original's Pages Router runs on; the move upgrades React too; every other library keeps its version. Written into the pass
  criteria (PREREG.md) and the guardrails of `SKILL.md`; it becomes a rule once the port shows what the upgrade touched.

- 4. Dependencies: `@boxyhq/react-ui` 3.5.3 lists `react`/`react-dom` ^18 as *dependencies*, so `npm install` with React 19 at
  the root nested a React 18 copy under it (`npm install --package-lock-only`, 18 Dec). `overrides` in `package.json` point it at the
  root copy; the lock has no nested React. Rule: `deps.01`.
- 5. The original, built and run on the Linux box (Docker, 18 Dec): an anonymous `GET /api/teams` answers 307 with
  `Location: /auth/login?callbackUrl=http%3A%2F%2Flocalhost%3A4002%2Fapi%2Fteams`: a relative target whose `callbackUrl` names the
  server's own host and port, not the request's. Both containers listen on 4002, so both write the same address. Rule: `pre-port.06`.
- 6. Same run: `/en/auth/login` and `/en` answer 200 with the page; `/en/teams` (anonymous) redirects with `callbackUrl=.../teams`, the
  locale taken off. The port's middleware strips `/en`, guards the rest and rewrites; `callbackUrl` is built from the stripped URL.
  Rule: `i18n.02`.
- 7. Same run: `PATCH /api/teams` with the body `{bad` and a session answers `400`, status text and body `Invalid JSON`, no
  Content-Type: Next.js' body parser runs before the method switch. `lib/route.ts` parses first and answers bytes (a string body
  would get `text/plain`). Rules: `api.05`, `api.06`.
- 8. Same run: `OPTIONS` and `HEAD /api/teams` answer the JSON 405 with `Allow: GET, POST`; `/api/hello` (no switch) answers 200 to
  `OPTIONS`. Every route handler exports all seven methods. Rule: `api.04`.
- 9. Same run: credentials sign-in with `json=true` answers 200 `{"url":"http://localhost:4002"}` with
  `Set-Cookie: next-auth.session-token=...; Path=/; Expires=...; HttpOnly; SameSite=Lax`; a wrong password 401 with
  `.../api/auth/error?error=invalid-credentials`. The corpus signs in this way (CSRF cookie captured from `/api/auth/csrf`).
- 10. Reading NextAuth's `getServerSession` for the port: with `(req, res, options)` it writes the refreshed session cookie on
  `res`; the App Router form `(options)` has nowhere to write it. `lib/session.ts` collects it and `lib/route.ts` adds it to the
  Response. Rule: `auth.02`.
- 11. `styles/globals.css` gives `#__next` `h-full`, and the auth layout's `min-h-full` depends on it; the App Router has no
  `#__next`. The root layout keeps `<div id="__next">`. Rule: `layout.09`.
- 12. First `next build` of the port (Linux box): lint failed on handler arguments the port no longer used and on the landing
  page's literal "BoxyHQ", which the original's ESLint config exempted for `pages/index.tsx` only; the exemption now names
  `app/home-page.tsx`. Not a rule: a config path.
- 13. Type check: `import i18next from 'i18next'` resolved to the original's `i18next.d.ts` at the root (`baseUrl: "."`), moved
  under `types/`. Rule: `i18n.04`.
- 14. Second build: "Failed to collect page data for /api/teams/[slug]/payments/create-checkout-session": `new Stripe('')` at
  module scope throws without a key, and the App Router loads route handler modules while building. The client is created on
  first use. Rule: `api.10`.
- 15. Third build: prerendering every page failed with "Cannot read properties of undefined (reading 'ReactCurrentOwner')":
  `@boxyhq/react-ui` (3.5.3, and 3.6.0, the newest) inlines React 18's jsx-runtime. A webpack loader points the bundle's runtime
  binding at React 19's `react/jsx-runtime` and fails the build if the pattern changes. `@retracedhq/logs-viewer` inlines the same
  runtime; it is loaded only for a user allowed to read the audit log with Retraced configured, which the proof does not reach.
  Rule: `deps.02`.
- 16. Fourth build: an `app/500` route made `next build` fail (`rename .next/export/500.html`). Server errors go to `app/error.tsx`
  with the 500 markup; `/500` is no longer a page of its own. Rule: `layout.10`.
- 17. `/teams` and `/auth/idp-login` were `getStaticProps` pages that read the query; `useSearchParams` in a prerendered page must sit
  in `<Suspense>` or the build fails. Rule: `layout.11`.
- 18. Not ported exactly (page agent's report, checked in the code): the invitation page's title (built from data fetched in the
  browser) is the root title; `/teams/switch` no longer deletes the `pending-invite` cookie while rendering (a server component
  cannot set cookies, and nothing in the application sets that cookie).
- 19. First complete hosted API run (50207081851, branch `npa/port`, preview): **343 of 350 items**, noise 2 of 306 (the random
  `apiKey` of a new key, not counted). Four findings: `DELETE` on NextAuth routes (`/api/auth/csrf`, `/providers`, `/session`,
  `/callback/credentials`) answered 400 with `text/plain;charset=UTF-8` on the port and no Content-Type on the original (NextAuth's
  route handler returns a string Response). The `[...nextauth]` route now sends such bodies as bytes. Rule: `auth.01`.
- 20. Same run: `POST /api/auth/join` with a null JSON body, both 500, message "Cannot destructure property 'name' of 'a.body'"
  (original) against "... of 'b'" (port): the text of a TypeError carries the minified names of the handler's code. The handler now
  destructures `req.body` from its first argument, as the original did. One-off.
- 21. First complete hosted web run (50207086453, preview): **40 of 46**, noise floor 0 px. `landing` failed at both viewports:
  the port sent `/` to the sign-in page. With the `i18n` config the original's middleware matcher only ever saw locale-prefixed paths,
  and `/` (`/en`) never matched it, so the landing page was open; the port's middleware lets `/` through. Rule: `i18n.05`.
- 22. Same run: `login-en-prefix` (both viewports), `team-invite-sent` (desktop) and `dashboard-redirect` (phone) differed only in
  the shell logo: a broken image with its alt text on one side, nothing yet on the other. The logo host was routed to `192.0.2.1`,
  where the image optimizer's request hangs, so the result depended on timing; now `127.0.0.1` (refused at once). The same run
  showed the invitation toast "HTTP-Code: 401" on both sides: the original calls Svix's live API with the key "undefined". Svix's
  hosts are now routed to `127.0.0.1` too. PREREG amendment of 18 Dec. Not a rule of the pair: setup (`pre-port.05` covers it).
- 23. Second hosted API run (50215515481): **348 of 350, 0 findings counted**, noise 2 of 306: the two items left are the random
  `data.apiKey` of a newly created key, which differs between two runs of the original. Masked in the config (PREREG amendment of
  18 Dec). Not a rule: a property of this application's API.
- 24. Second hosted web run (50215519307): **45 of 46**, noise floor 0 px. `landing` passes at both viewports with the check without
  JavaScript. The one failure: `dashboard-redirect` on the phone, "accessibility label BoxyHQ (visually hidden in the original) is
  not in the port": the Pages Router's route announcer `<p aria-live>` holds the title after `router.push`; the App Router's announcer
  lives in a shadow root the capture does not read. Hypotheses tried: none changed in the port (adding a fake announcer would only
  copy the answer). Left open. Rule: `check.01`.
- 25. First hosted defect run (50219293228, `--noise-runs 0`, probes and matrix on): baseline clean; A1, A4, A5, A7, A8, A9
  caught; A10 missed as predicted; **A2 missed**: `POST /api/teams` answered 500 `{"error":{"message":"fetch failed"}}` on both
  sides before the status line the defect changes. Cause: Svix configured with the key "undefined" (entry 22). Fixed in the setup
  (`FEATURE_TEAM_WEBHOOK=false`, PREREG amendment). A3 and A6 did not build: their patches left an import unused and the port's
  lint failed the build; the patches now keep the import referenced. Not rules: the defect table and the setup.
- 26. After the merge, Dependabot flagged five transitive packages of the port's lockfile; a proof port's dependencies change only in
  its own pull request, so they were updated here with `npm update <names> --package-lock-only` (no `package.json` change), each to
  the patched version Dependabot named: `cross-spawn` 7.0.6 to 7.1.2; `fast-xml-parser` (through `@aws-sdk/xml-builder` and
  `@aws-sdk/client-sesv2`, pulled in by the embedded SAML Jackson) 5.5.8 to none: the newer `@aws-sdk/xml-builder` 3.972.45 no longer
  depends on it; `semver` 6.3.1 to 6.3.2 (Babel and ESLint plugins, build only); `engine.io` 6.6.4 to 6.6.13 (with `ws` 8.23.3);
  `terser` 5.47.1 to 5.51.4 (build only). None is loaded by a page or route the proofs compare; both proofs run again on `main`.
- 27. Dependabot then flagged 13 more packages of the port (next and sharp, undici, qs, fast-uri, lodash-es, source-map-js, nodemailer,
  i18next, zod, @azure/msal-node, @sentry/nextjs through @opentelemetry, basic-ftp and release-it). Updated within each package's
  major: `next` and `eslint-config-next` 15.5.14 to 15.5.31, `sharp` 0.34.5 to 0.35.6 (in `next`'s own range), `next-auth` 4.24.15,
  `@sentry/nextjs` 10.78.2, `svix` 1.99.1, `@boxyhq/react-ui` 3.6.0 (the React 18 runtime loader, `deps.02`, still matches it),
  `nodemailer` 7.0.13, `zod` 3.25.76, `i18next` 25.10.10, `postcss` 8.5.35 (also for `next`, which pinned 8.4.31); `npm audit fix`
  for the rest, and `overrides` within the same major for packages deeper in the tree (`axios`, `lodash`, `node-forge`,
  `@xmldom/xmldom` 0.9, `@grpc/grpc-js`, `mongodb` 7 under SAML Jackson, `typeorm` 0.3.31, `mysql2`, `ip-address`,
  `brace-expansion` 2, `minimatch` 9, `protobufjs` 8, `react-router`/`react-router-dom` 7.18.8). `npm audit --omit=dev`: 77
  findings (6 critical, 34 high) down to 32 (3 critical, 6 high). Left, with reasons: `zod` (fixed only in 4.x, whose validation
  messages differ, and the API proof compares them: the original's `Validation Error: ...` texts); `nodemailer`, and through it
  `next-auth` and `@next-auth/prisma-adapter` (fixed only from 8.0.9, a new major of the mail library whose messages the API proof
  compares; the original pins 7.x); `tedious`/`mssql` and `typeorm` through `mongodb` 6 (inside `@boxyhq/saml-jackson` 26.2.0, the
  newest release: the fixes need `tedious` 21 and `mongodb` 7, majors that library does not accept; the proof runs on PostgreSQL and
  none of these drivers is loaded). No pattern for other ports beyond `pre-port.07`; not a rule.
- 28. First API ledger run after the dependency update (50249547268): **129 of 350**, 221 close, noise 0. Since #502 (merged the
  same day) every run compares more response headers. Two differences, no body, status or row: `Content-Type` parameters on 201
  results (`res.json` sent `charset=utf-8`, `NextResponse.json` none): fixed with one wrapper in `lib/route.ts`, rule `api.11`; and
  `Vary` on 221 results (the App Router's `rsc, next-router-*` against the original's `Accept-Encoding` or nothing). Read in
  Next.js 15.5.31's `dist/server/base-server.js` (`setVaryHeader`, `appendHeader('vary', ...)` for every app path) and
  `dist/server/send-response.js` (a route handler's `Vary` is appended, never replaces it): not fixable in the port under
  `next start`. Left open, rule `api.12`. The dependency update did not cause either: the earlier 350 of 350 run (50233845231) was
  judged before #502.
- 29. API ledger run 50258986601 (after #623): 129 of 350 still, but the charset findings fell from 201 to 12: all were the 405 of
  a method the original's switch did not handle, which `methods()` answered before its wrapper ran. The shared 405 now carries the
  charset itself (`api.11` covers it). The 221 `Vary` results are unchanged (`api.12`, open).

### Second path: API routes kept in `pages/api` (PREREG-pages-api.md, from 19 December 2026)

- pages-api 1. Assembled as pre-registered: the first path's port with `app/api` and `lib/route.ts` removed, the original's 42
  files of `pages/api` copied unchanged, and the original's `lib/nextAuth.ts`, `lib/session.ts`, `models/user.ts`,
  `models/team.ts`, `lib/server-common.ts` and `lib/guards/team-sso.ts` back in place of the first path's versions.
- pages-api 2. The three server components that read the session (`settings/account`, `teams/[slug]/audit-logs`, `teams/switch`)
  call the original `getSession(req, res)` through `lib/session-app.ts`, which builds the request from `next/headers`. It is a
  file of its own: a module that `pages/api` loads must not import `next/headers` (Next.js refuses it in the `pages/` tree).
- pages-api 3. First `next build` (fb box, Docker): "Type error: 'searchParams' is possibly 'null'" in
  `app/auth/idp-login/idp-login-page.tsx`. With a `pages/` folder in the application, Next.js types `useSearchParams`, `useParams`
  and `usePathname` from `next/navigation` as possibly `null` (they are, on a Pages Router page). The first path had no `pages/`
  folder, so its port never saw it. Fixed with `?.` at the eight places that read them (`searchParams?.get`, `useParams()?.token`);
  no behaviour changes on an App Router page, where they are never null. Planted defect PW6's search text follows the new line.
- pages-api 4. The web defect PW4 is judged on `team-settings` only: `dashboard-redirect`, also named in the pre-registration,
  fails on the phone for the unchanged port (`check.01`), so the mutants script uses no row with it, as for the first path.
- pages-api 5. After the merge (#697), Dependabot flagged the variant's lockfile (#712 to #717, closed): `undici`, `basic-ftp` and
  `semver` under `release-it`, plus `nodemailer` and `i18next`. `release-it` (the original's release script, a dev tool never
  built or loaded by the application) 20.0.1 to 21.3.0, which brings `undici` 7.30.2 and `basic-ftp` 6.2.6; `semver` 7.7.4 to
  7.8.6 within its major (`npm update --package-lock-only`). Packages the application loads that changed: `semver` 7.8.6,
  `log-symbols` 7.0.1, `tinyglobby` 0.2.17. Left, with the first path's reasons (entry 27): `nodemailer` (fixed only in a new major
  whose messages the API proof compares; the original pins 7.x) and `i18next` (25 to 27 is two majors of the translation runtime
  the pages use). The API and web ledger runs are repeated on the updated lockfile.
- pages-api 6. First web defect run (50408822777, from `main`): control clean; PW2, PW3, PW4 caught on both viewports, PW5 on
  `team-invite-sent` at desktop only, PW6 missed as predicted; **PW1 did not build** (`error`). The run's artifact
  keeps only the results table, not the build log, so the cause is not proven; the likely one is the port's lint in `next build`
  rejecting the patch's `(await getSession(...)) && null` (as A3 and A6 of the first path, entry 25). The patch now returns `null`
  after referencing the call's inputs; the defect itself (no session for server components) is unchanged. Not a rule.
- pages-api 7. Second web defect run (50423521024, after #750): PW1 still did not build, so the lint guess of entry pages-api 6 was
  not the cause (or not the only one); the cause stays unknown until the build log is kept or the patch is built by hand. PW5 was
  not caught this time (caught at one state before): counted as missed. Pages: 3 of 6 caught at both viewports (PW2, PW3, PW4),
  PW6 missed as predicted, PW5 missed, PW1 not run. Open.
- pages-api 8. With `defect_logs` (#763) the third web defect run (50447879289) kept PW1's build log: **TypeScript, not lint**.
  Both PW1 patches make the helper's return type `null`, so `session?.user` in `teams/[slug]/audit-logs/page.tsx` narrows to
  `never` ("Property 'user' does not exist on type 'never'"). The guess in entries pages-api 6 and 7 was wrong. The patch now
  returns `null` typed as the original `getSession` result, so it builds; the defect is unchanged. Same run: PW2, PW3, PW4 caught
  at both viewports again, PW5 and PW6 missed (PW5 missed in two of three runs). PW1 is not yet judged; it runs in the next
  web defect run. Not a rule.

## Turned into rules

<!-- The rule ids (as in mappings/ or checklists/) that these entries became, one per line: `routing.03: from entry 2`. -->

- pre-port.04: from entry 1
- pre-port.05: from entry 2
- deps.01: from entry 4
- pre-port.06: from entry 5
- i18n.02: from entry 6
- api.05: from entry 7
- api.06: from entry 7
- api.04: from entry 8
- auth.02: from entry 10
- layout.09: from entry 11
- i18n.04: from entry 13
- api.10: from entry 14
- deps.02: from entry 15
- layout.10: from entry 16
- layout.11: from entry 17
- auth.01: from entry 19
- i18n.05: from entry 21
- check.01: from entry 24
- api.11: from entry 28
- api.12: from entry 28

## Not turned into rules

- Entry 12: a path in the original's ESLint config, specific to this application.
- Entry 18: the two places where this port differs from the original, kept here and in `proof/README.md`.
- Entry 20: a TypeError's text depends on how the minifier names variables; the rule would be "keep the handler's shape", which `api.07` already implies.
- Entry 9: how NextAuth answers a credentials sign-in; it shaped the corpus, not the port.
