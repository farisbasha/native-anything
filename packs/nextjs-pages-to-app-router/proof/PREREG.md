# Pre-registration: nextjs-pages-to-app-router

Written 18 December 2026, **before any line of the port exists**. The original was read (every page, the API routes listed
below, the middleware, layouts, hooks, the models they call, the i18n set-up); it was not built or captured for this file, so no
noise floor is claimed here, and a state that turns out to be unreachable is dropped by a dated amendment, never silently.

Why this pair: the Pages Router is still how a very large share of Next.js applications are written, and React Server
Components, nested layouts, the Metadata API and streaming exist only in the App Router. The two routers share a framework
name and most of the component code, so the move looks mechanical; the differences sit in the layer every page touches:
`getServerSideProps` / `getStaticProps` and their `redirect` / `notFound` results, `_app` and `_document`, `next/head`,
`next/router` (`query`, `isReady`, `push`), `pages/api` handlers (`req.method` switches, the body parser, `res.status().json()`),
the `i18n` key of `next.config.js` (not supported by the App Router), and where session and data reads run.

## Application

- Repository: https://github.com/boxyhq/saas-starter-kit
- Commit: abc9b686823cbfb4973c79bc36fea37a3244be6c (8 May 2026, the head of `main` on 18 December 2026)
- Licence: Apache-2.0, `LICENSE` at that commit (no `NOTICE` file at the pin). The port carries the licence as `LICENSE-original`.
- What it is and who uses it: BoxyHQ's "Enterprise SaaS Starter Kit" (about 5,000 stars), a multi-tenant team application that
  companies fork as the base of their product: sign-up and sign-in (NextAuth 4, credentials, magic link, GitHub, Google, SAML SSO),
  teams with members, roles and invitations, API keys, webhooks (Svix), audit logs (Retraced), SAML SSO and directory sync
  (embedded SAML Jackson), Stripe billing. Next.js 15.5.14 Pages Router, React 18.3.1, `next-i18next` 15.4, Prisma 6.10 on
  PostgreSQL, Tailwind 3.4 with daisyUI 4, SWR, Formik.
- Size: 33 files under `pages/` outside `pages/api` (2,600 lines) and 42 API routes under `pages/api`, a `middleware.ts`, about 9,700 lines of
  components, hooks, models and `lib/` that the pages share. 26 pages have `getServerSideProps` and 4 `getStaticProps`; 19 set a
  `getLayout`; 8 files import `next/head`; 17 component and hook files read `next/router`; 54 read `next-i18next`.
- Candidates you looked at and why you did not use them:
  - umami-software/umami (MIT, about 40,900 stars): its `src/app/` shows the App Router is already in place at `master`; an old Pages
    Router pin would mean porting against a code base its own team has since ported (the answer in the same history), and its
    screens are charts and maps of tracked traffic.
  - nextjs/saas-starter (MIT): already App Router (it is the original of `nextjs-to-laravel`).
  - shadcn-ui/taxonomy (MIT) and vercel/commerce: App Router already; commerce needs a Shopify store.
  - reck1ess/next-realworld-example-app: no licence on the repository, and it reads a live Conduit API.
  - ixartz/Next-js-Boilerplate (MIT, about 13,100 stars): a starter on the App Router.
  - calcom/cal.com: a monorepo of many packages with both routers already mixed and many external services; too large to run offline.

| Pages Router feature | Where in the original |
|---|---|
| `getServerSideProps` with `serverSideTranslations`, server-only props (`env.teamFeatures`, `csrfToken`, `authProviders`) | almost every page, for example `pages/auth/login.tsx`, `pages/teams/[slug]/members.tsx` |
| `getServerSideProps` returning `notFound: true` | `pages/teams/[slug]/billing.tsx`, `webhooks.tsx`, `audit-logs.tsx`, `sso.tsx`, `directory-sync.tsx`, `api-keys.tsx` (feature switches), `pages/settings/account.tsx`, `pages/auth/unlock-account.tsx`, `pages/auth/verify-email-token.tsx` |
| `getServerSideProps` returning `redirect` | `pages/index.tsx` (`HIDE_LANDING_PAGE`), `pages/auth/unlock-account.tsx`, `pages/auth/verify-email-token.tsx`, `pages/auth/sso/idp-select.tsx` |
| `getServerSideProps` reading the session and the database | `pages/teams/[slug]/audit-logs.tsx` (`getSession`, `getTeamMember`, `throwIfNotAllowed`), `pages/settings/account.tsx` |
| `getStaticProps` | `pages/dashboard.tsx`, `pages/teams/index.tsx`, `pages/404.tsx`, `pages/500.tsx` |
| `_app.tsx`: `appWithTranslation`, `SessionProvider`, `Toaster`, `Themer`, global CSS, `getLayout` per page with `AccountLayout` as default | `pages/_app.tsx` |
| `_document.tsx`: `<Html lang="en" className="h-full" data-theme="boxyhq">`, `<body className="h-full">` | `pages/_document.tsx` |
| `next/head` (title, favicon) | `_app.tsx` and 7 pages |
| dynamic routes `[slug]`, `[token]`, `[id]`, catch-alls `[...nextauth]`, `[...directory]` | `pages/teams/[slug]/*`, `pages/invitations/[token].tsx`, `pages/api/**` |
| `next/router`: `useRouter().query`, `isReady`, `push`, `asPath` | `hooks/useTeam.ts`, `components/shared/shell/*`, `pages/teams/index.tsx` (`?newTeam=true`), `pages/auth/login.tsx` (`?error`, `?token`) |
| `pages/api` handlers: `req.method` switch, 405 with `Allow`, `req.body` parsed by Next, `req.query`, `res.status().json()` | all 42 API routes |
| `middleware.ts`: guard with `micromatch` and `getToken`, redirect to `/auth/login?callbackUrl=...`, CSP request header | `middleware.ts` |
| `i18n` in `next.config.js` (`locales: ['en']`, default `en`): the router also knows locale-prefixed paths such as `/en/...` | `next-i18next.config.js`, `next.config.js` |
| `rewrites` and `headers` in `next.config.js` | `/.well-known/saml.cer`, `/.well-known/saml-configuration`; HSTS, `X-Frame-Options`, `X-Content-Type-Options` |
| **Not exercised by the proof** | OAuth providers (GitHub, Google), magic link, SAML SSO, directory sync, SCIM, Stripe, Svix, Retraced, Slack, Mixpanel, reCAPTCHA, Sentry: each needs an account or a service that the offline run does not have. The port still moves their pages and handlers. |

## Proof kind and setup

- Kind: **both web and API from one port** (`surfaces: [web, api]`, as `nextjs-to-laravel`): the API proof in
  `examples/api-nextjs-pages-to-app-router/` holds the rig and the `port/`; the web proof in
  `packs/nextjs-pages-to-app-router/examples/saas-starter-kit/` points its `portDir` at that `port/` and starts both sides with the same rig.
  Cards: `harness/contrib/pack-api.md` and `pack-web.md`.
- Both sides run in Docker on the hosted runners: node 22, PostgreSQL 16.4 (the version of the original's `docker-compose.yml`),
  `prisma generate` and `next build` in the image, the schema applied with the original's migrations, then **our own SQL seed**
  (the original's `prisma/seed.ts` uses faker and random passwords, so it is not used). The seed: three users (Ada, owner of team
  `acme`; Bob, member of `acme` and owner of `bobs-lab`; Cara, in no team), one pending invitation, one API key, fixed dates and
  bcrypt hashes of cost 12.
- Outside addresses: the shell's logo is `next/image` with `https://boxyhq.com/img/logo.png`, so the server's image optimizer
  fetches it; the account page shows a `api.dicebear.com` avatar for a user without an image. Both containers get
  `--add-host` entries that send `boxyhq.com` and `api.dicebear.com` to an address where nothing answers, so those requests fail
  the same way on both sides on every run (the browser's own favicon request is not drawn and not compared).
- Environment, the same on both sides: `AUTH_PROVIDERS=credentials`, `NEXTAUTH_SESSION_STRATEGY=jwt`, a fixed `NEXTAUTH_SECRET`,
  `NEXTAUTH_URL` and `APP_URL` at the container's own address, `CONFIRM_EMAIL=false`, `NEXT_PUBLIC_DARK_MODE=false`, no Stripe,
  Svix, Retraced, Jackson, Sentry, Mixpanel or reCAPTCHA keys (so payments are off by the original's own rule), SMTP pointed at the
  proof's mail sink in the API proof and unset in the web proof. Both servers listen on the same port inside their containers.
- The original is built from the pinned commit **unchanged**; the port is the same application moved to the App Router. Its
  components, hooks, models, Prisma schema, styles and texts are the original's, changed only where the router change needs it.
- Web: headless Chrome on the hosted ubuntu runner, phone 384 x 762 (`galaxy-a22-5g`) and desktop 1280 x 900, light,
  page clock frozen at the default, `pageChecks.console` on, `pageChecks.withoutJavaScript` for `landing`
  (the one compared page the server renders with its content: pages in the account shell render a spinner on the server until
  the session is known, `components/shared/shell/AppShell.tsx`), reset of the database before every capture run.
- API: `rwa prove api` with the requests below, generated probes, the access matrix with roles Ada, Bob and Cara, the database
  diff (users, teams, team members, invitations, API keys, password resets), the SMTP sink, `normalise.cookies: true`, one noise run.

## What will be compared

Web: 23 states, each at both viewports (46 results). Every state starts from a fresh browser and a fresh page load; a signed-in
state signs in through the login form first.

| Id | Request or state | How it is reached | Why it matters |
|---|---|---|---|
| landing | landing page | `/` | `getServerSideProps` + translations, the page's own `getLayout` (no shell); server-rendered (checked without JavaScript) |
| login | sign-in form | `/auth/login` | `csrfToken` and `authProviders` from `getServerSideProps`, `AuthLayout`, `useSession` |
| login-wrong-password | sign-in error | wrong password, submit | NextAuth credentials error shown in the alert |
| login-en-prefix | sign-in under the locale prefix | `/en/auth/login` | what the original's `i18n` routing answers there; the App Router has no `i18n` key |
| join | sign-up form | `/auth/join` | form with team name |
| join-existing-email | sign-up error | Ada's email, submit | `POST /api/auth/join` error shown as a toast |
| forgot-password | password reset request form | `/auth/forgot-password` | a signed-out page of the `AuthLayout` |
| guard-signed-out | middleware guard | `/teams/acme/members`, signed out | redirect to `/auth/login?callbackUrl=...` |
| dashboard-redirect | first page after sign-in | sign in as Ada | `/dashboard` (`getStaticProps` page) pushes to `/teams/acme/settings` |
| team-settings | team settings | Ada, `/teams/acme/settings` | `[slug]` from the router, team tabs, feature switches from the server |
| team-members | members and pending invitations | Ada, `/teams/acme/members` | two lists from two API routes |
| team-api-keys | API keys | Ada, `/teams/acme/api-keys` | the seeded key with its date |
| teams-list | all teams | Ada, `/teams` | |
| teams-new-modal | create-team dialog | Ada, `/teams?newTeam=true` | a query read through the router opens a dialog |
| team-invite-sent | member invited | Ada, members, invite `eve@example.com` | `POST` invitation, toast, the pending list refreshed |
| billing-off | feature switched off | Ada, `/teams/acme/billing` | `getServerSideProps` `notFound: true` gives the 404 page |
| audit-logs-member-denied | access check on the server | Bob, `/teams/acme/audit-logs` | `getServerSideProps` reads the session and the team role; Bob may not read the audit log |
| team-other-denied | team of someone else | Cara, `/teams/acme/settings` | the API's access error shown in the page |
| account | account settings | Ada, `/settings/account` | session user in the form |
| account-name-saved | account saved | Ada, change the name, save | `PUT /api/users`, toast, the session updated |
| security | security settings | Ada, `/settings/security` | password form |
| invitation-unknown | unknown invitation | `/invitations/no-such-token`, signed out | dynamic `[token]` route, allowed by the middleware |
| not-found | unknown page | Ada, `/no-such-page` | custom `pages/404.tsx` in the account shell (signed out, the middleware sends the visitor to sign-in) |

`team-settings` is the page `dashboard-redirect` lands on, captured from its own address too.

API: about 60 requests in these groups, each group with signed-out, wrong-user and bad-input cases, plus the generated probes.

| Id | Request group | How it is reached | Why it matters |
|---|---|---|---|
| health | `GET /api/health`, `GET /api/hello` | anonymous | the two routes the middleware leaves open without a pattern of their own |
| auth | `GET /api/auth/csrf`, `/providers`, `/session`; `POST /api/auth/callback/credentials` (right, wrong and unknown user) | CSRF token and cookie captured, then the form post | NextAuth under a route handler: cookies, redirects, error codes |
| guard | anonymous `GET /api/teams`, `/teams/acme/settings`, `/en/teams`, a garbage session cookie | no session | middleware redirect status and `Location` with its `callbackUrl` |
| teams | `GET`/`POST /api/teams`, `GET`/`PUT`/`DELETE /api/teams/[slug]`, duplicate name, unknown slug, another user's team | Ada, Bob, Cara | the `[slug]` handlers, access checks, 405 with `Allow` |
| members | `GET`/`PATCH`/`DELETE`/`PUT /api/teams/[slug]/members` | owner, member, outsider | role rules, the `memberId` in the query string |
| invitations | `GET`/`POST`/`PUT` (accept)/`DELETE /api/teams/[slug]/invitations`, `GET /api/invitations/[token]` | Ada; Cara accepts; unknown token | mail to the sink, database rows |
| api-keys | `GET`/`POST /api/teams/[slug]/api-keys`, `DELETE .../[apiKeyId]` | Ada, Bob | created key masked as a token; access |
| permissions | `GET /api/teams/[slug]/permissions` | each role | the role table |
| account | `PUT /api/users`, `PUT /api/password` (right and wrong current password) | Ada | validation messages, bcrypt cost in the database |
| join | `POST /api/auth/join` (new, existing email, bad email, missing team) | anonymous | user and team rows, error texts |
| forgot-password | `POST /api/auth/forgot-password` (known, unknown email) | anonymous | mail to the sink, `password_resets` row |
| unknown | `GET /api/no-such-route`, wrong methods, bad JSON bodies | anonymous and Ada | the defaults of `pages/api` (404 page, 405, body parser errors) against route handlers |

## Pass criteria

- Web: every state at both viewports (46 results, 23 states) passes structure at the default same-browser tolerances, replica at
  the original's own noise floor, the console check, and for `landing` the check without JavaScript; no waiver, no
  ignore rule, no hand-typed tolerance; a state that is not captured fails.
- API: every request, probe, table and access-matrix cell passes at the defaults with no waiver; the noise run of the original is
  clean or its differences are fixed in the setup (seed, clock, sort), never waived.
- The port: Next.js 15.5.14 with the App Router only (no `pages/` folder left), React 19 ([upgrade guide](https://nextjs.org/docs/app/guides/upgrading/version-15): "The minimum versions of `react` and `react-dom` is now 19"; the
  `peerDependencies` of `next@15.5.14` still accept `^18.2.0`, which the original's Pages Router uses), route handlers
  (`app/api/**/route.ts`) for every API route, the Metadata API for every `next/head`, layouts for `_app`, `_document` and
  `getLayout`, server components for what `getServerSideProps` / `getStaticProps` computed on the server, `next/navigation` for
  `next/router`, and the translations without `next-i18next`. NextAuth 4, Prisma, SWR, Formik and the components stay.
- At least twelve planted defects, written now (below), each run alone on a copy of the finished port, each caught or missed with a
  reason, plus the unchanged port as a control that must pass.
- The proofs that count are the hosted runs from `main` (the ledger); the pack is verified only when both surfaces pass there.

Planted defects, fixed before the port:

| Id | Surface | Defect | Expected to show it |
|---|---|---|---|
| W1 landing-client-only | web | the landing sections are loaded with `next/dynamic` and `ssr: false` | `landing` without JavaScript |
| W2 theme-attribute-dropped | web | the root layout drops `data-theme="boxyhq"` from `<html>` | every state (daisyUI colours) |
| W3 height-classes-dropped | web | the root layout drops `className="h-full"` from `<html>` and `<body>` | states of the shell and the auth layout, if their height depends on it |
| W4 slug-param-renamed | web | `useTeam` reads `useParams().teamSlug` instead of `slug` | every team page |
| W5 new-team-query-ignored | web | the teams page no longer reads `newTeam` from the search parameters | `teams-new-modal` |
| W6 not-found-not-called | web | the billing page renders instead of calling `notFound()` when payments are off | `billing-off` |
| W7 server-access-check-dropped | web | the audit-logs page skips `throwIfNotAllowed` on the server | `audit-logs-member-denied` |
| W8 toaster-dropped | web | the root layout leaves out `<Toaster />` | `account-name-saved`, `team-invite-sent`, `join-existing-email` |
| W9 translations-missing | web | the client i18n provider starts without the `common` resources (keys shown instead of texts) | every state |
| W10 locale-prefix-404 | web | nothing serves `/en/...` (no rewrite) | `login-en-prefix` |
| W11 login-error-query-ignored | web | the login page stops reading `?error=` | none of the states (no state opens `?error=`): predicted **missed** |
| W12 title-wrong | web | the login page's `metadata.title` is the landing page's | none: the document title is not drawn; predicted **missed** unless the structure check reads the title |
| A1 allow-header-dropped | api | the members handler answers an unsupported method with Next's own empty 405 instead of the JSON error and `Allow` | members, `method-unsupported` probes |
| A2 create-team-201 | api | `POST /api/teams` answers 201 instead of 200 | teams |
| A3 team-access-check-dropped | api | `GET /api/teams/[slug]` no longer calls `throwIfNoTeamAccess` | teams (Cara reads `acme`), access matrix |
| A4 member-role-check-dropped | api | `DELETE .../members` skips `throwIfNotAllowed` | members (Bob removes Ada), access matrix |
| A5 member-id-from-body | api | `DELETE .../members` reads `memberId` from the JSON body instead of the query string | members |
| A6 invitation-mail-dropped | api | the invitation handler no longer sends the mail | invitations (mail sink) |
| A7 bcrypt-cost-10 | api | `POST /api/auth/join` hashes with cost 10 | join (database, `bcrypt-cost`) |
| A8 guard-308 | api | the middleware redirects with 308 instead of 307 | guard |
| A9 bad-json-unhandled | api | a route handler lets `await req.json()` throw on a bad body instead of answering what the original's body parser answers | `body-bad-json` probes |
| A10 session-max-age-1-day | api | NextAuth `session.maxAge` set to one day | predicted **missed**: the cookie comparison reads whether an expiry is present, not its date |

Rules for the port: written from this pack's files, the original's source, the official Next.js App Router migration guide and
API reference, and the NextAuth and i18next documentation. No coordinate, size, colour or text value is taken from the original's
captures or from a judge's output: the markup and classes are the original's components. The whole port is written before anything
is compared; the numbers of the first complete run are kept as they are. Every place where the pack was wrong or silent is logged in
`PORT-LOG.md`. No change to a comparator, a tolerance, the flow, the seed or these lists after the port starts, except as a dated
amendment below.

## Not compared

OAuth sign-in (GitHub, Google), magic link and email verification (`CONFIRM_EMAIL=false`), SAML SSO, directory sync, SCIM,
the OAuth/OIDC endpoints of the embedded Jackson, Stripe checkout and webhooks, Svix webhooks, the Retraced audit-log viewer for an
allowed user, Slack, Mixpanel, reCAPTCHA, Sentry, the `database` session strategy and `/api/sessions`, dark mode
(`NEXT_PUBLIC_DARK_MODE=false`), `HIDE_LANDING_PAGE=true`, the response headers of `next.config.js` and the CSP of the middleware
(the API comparator reads status, content type, `Allow`, `Location`, `WWW-Authenticate` and cookies only), the HTML the server sends
for pages other than `landing`, the part of a page below the first screen, hover, focus, scrolling, animation,
other browsers, viewports between 384 and 1280 px, load and concurrency, the `/500` page, and the document title.

## Amendments

<!-- Empty until the port starts. Each change after that: date, what changed, why. Never change a criterion to fit a result. -->

- 18 December 2026, after the first hosted web run (50207086453): the outside hosts that are sent nowhere now also include Svix's
  API hosts (`api.svix.com`, `api.eu.svix.com`, `api.us.svix.com`, `api.in.svix.com`), and "nowhere" is `127.0.0.1` inside the
  containers instead of `192.0.2.1`. Why: with `SVIX_API_KEY` unset the original's `lib/env.ts` passes the string "undefined" to Svix,
  so inviting a member called Svix's live API (both sides showed its 401 in a toast); and `192.0.2.1` made the logo request hang, so
  whether a capture showed the broken logo depended on timing. Both changes are to the setup of both sides; no state, request,
  threshold or defect changed.
- 18 December 2026, after the second hosted API run (50215515481, 348 of 350, no finding counted): the body normaliser masks
  `data.apiKey`, the secret that `POST /api/teams/[slug]/api-keys` returns once. It is 64 random hex characters
  (`generateToken`, `lib/server-common.ts`), so it differs between two runs of the original itself (the noise run listed both
  items); the default token masks do not recognise it. Fixed in the setup like a random id, the value only: the field must still
  be present, a string, in the same place. No threshold, waiver, state or defect changed.
- 18 December 2026, after the first hosted defect run (50219293228): both sides start with `FEATURE_TEAM_WEBHOOK=false`. Why: with
  `SVIX_API_KEY` unset, the original's `lib/env.ts` gives Svix the string "undefined", so Svix counts as configured and every team
  creation (`POST /api/teams`, `POST /api/auth/join`) failed on both sides with a 500 "fetch failed" before its answer; planted
  defect A2 (201 instead of 200) could not be seen. The switch is the original's own (`lib/svix.ts`: Svix is off when webhooks are);
  the setup now matches what "no Svix keys" above meant. The Webhooks tab and page are off on both sides; no state, request,
  threshold or defect changed.

