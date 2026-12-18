# Pre-registration: nextjs-pages-to-app-router, second path "pages first, API later"

Written 19 December 2026, **before any line of this variant exists**. It is the second application entry of the pack, `app:
saas-starter-kit-pages-api`, on the same original as the first ([PREREG.md](PREREG.md)): boxyhq/saas-starter-kit at
`abc9b686823cbfb4973c79bc36fea37a3244be6c` (Apache-2.0). Everything [PREREG.md](PREREG.md) fixes (application, seed, outside
hosts, environment, the 23 web states at two viewports, the API requests, probes, access matrix, mail sink, "Not compared", its
three amendments) applies here unchanged unless this file says otherwise.

## Why a second path

Many teams move the pages to the App Router first and leave `pages/api` where it is: Next.js runs `app/` and `pages/` side
by side in one application, and its App Router migration guide is written for that incremental move. The first path (all API routes to route handlers)
cannot pass the API proof under the response-header comparison of #502: Next.js sets `Vary: rsc, next-router-state-tree,
next-router-prefetch, next-router-segment-prefetch` on every App Router response before the route handler runs and a handler can
only add to it (issue #638; ledger run 50265450846, 221 of 350 items). A `pages/api` route is answered by `handleApiRequest`
and never reaches that code (`next-server.ts`, `base-server.ts` `setVaryHeader` at Next.js 15.5). This variant tests whether
"pages first, API later" is a path a team can take and prove, and what it costs.

## The variant

- Folder: `examples/api-nextjs-pages-to-app-router-pages-api/` (API proof, `proof.json` with `app: "saas-starter-kit-pages-api"`)
  and `packs/nextjs-pages-to-app-router/examples/saas-starter-kit-pages-api/` (web proof, same `app`, `portDir` pointing at the
  variant's `port/`). The rig, seed, request corpus, flow and normalisers are copies of the first path's, byte for byte except
  names, image tags and folder paths.
- `app/` (pages, layouts, server components, the translations without `next-i18next`), `components/`, `hooks/`, styles,
  `middleware.ts`, `next.config.js`, `package.json` (Next.js 15.5.31, React 19) and the lockfile: the first path's port as it is
  on `main` when the variant starts.
- `app/api/` and `lib/route.ts` are removed. `pages/api/` is the original's 42 API routes **unchanged**, and the server modules they
  call take the original's request/response form again: `lib/nextAuth.ts` (`getAuthOptions(req, res)`), `lib/session.ts`
  (`getSession(req, res)`), `models/user.ts`, `models/team.ts`, `lib/server-common.ts`, `lib/guards/team-sso.ts` are the original's.
- The three server components that read the session (`settings/account`, `teams/[slug]/audit-logs`, `teams/switch`) get it
  through one new helper in `lib/session.ts` that builds the request from `next/headers` and calls the original `getSession`, the
  way the first path's `getSession()` does. That helper is the only new server code; every other change is logged in
  `PORT-LOG.md` under "pages-api" with the reason.

## Predictions

- API: the variant's API routes are the original's files on a newer Next.js 15.5 patch release with an `app/` folder next to
  them. Predicted: **every** item passes (350 or so, the same corpus and probes as the first path), with no `Vary` and no
  `charset` difference, and a clean noise run. Any difference is a finding about mixing the routers and is logged, not waived.
  One place where the routers meet: a path under `/api` that no API route matches (`unknown/api-route`, the `unknown-route`
  probes, the access matrix) is answered by a not-found page, the App Router's `app/not-found.tsx` here and the Pages Router's
  `pages/404.tsx` in the original. In the first path these items pass; predicted the same here, and if the App Router's
  not-found answer brings its router `Vary` to them, that is logged as a finding of this path, not waived.
- Web: the pages are the first path's. Predicted: the same result as the first path's latest web ledger run (45 of 46): the one
  open state, `dashboard-redirect` on the phone (route announcer in a shadow root, rule `check.01`, issue #637), fails unless
  the judge change of #637 has landed on `main` before the variant's ledger run, in which case it is predicted to pass. No
  workaround in the port (a copied announcer would copy the answer).
- Status: under the rules of [docs/proof-ledger.md](../../../docs/proof-ledger.md) ("More than one application"), `verified`
  needs the newest proof of **every** application to pass. So even a full pass of this variant leaves the pack `experimental`
  while the first path's API proof fails on `Vary`. That is reported to main as it is; the status logic is not changed here.

## Pass criteria

As in [PREREG.md](PREREG.md), with these two changes: `pages/api` stays (it is the point of this path), and the API routes are
the original's files; no other file under `pages/` exists. No waiver, ignore rule, hand-typed tolerance or threshold change.
The proofs that count are the hosted runs from `main`.

## Planted defects, fixed before the variant exists

Each alone, on a copy of the finished variant, plus the unchanged variant as a control that must be clean. API defects run with
the probes and the access matrix on; web defects on the states where they are visible, both viewports.

| Id | Surface | Defect | Expected to show it |
|---|---|---|---|
| PA1 allow-header-dropped | api | `pages/api/teams/[slug]/members.ts`: the unsupported-method branch no longer sets `Allow` | members, `method-unsupported` probes |
| PA2 create-team-201 | api | `pages/api/teams/index.ts`: `POST` answers 201 instead of 200 | teams |
| PA3 team-access-check-dropped | api | `pages/api/teams/[slug]/index.ts` no longer calls `throwIfNoTeamAccess` | teams (Cara reads `acme`), access matrix |
| PA4 member-role-check-dropped | api | `DELETE` members skips `throwIfNotAllowed` | members (Bob removes Ada), access matrix |
| PA5 session-cookie-not-renewed | api | `lib/session.ts` `getSession(req, res)` hands NextAuth a response that drops `Set-Cookie`, so API routes stop renewing the session cookie | Set-Cookie comparison on any signed-in API request |
| PA6 reset-mail-dropped | api | `pages/api/auth/forgot-password.ts` no longer sends the mail | forgot-password (mail sink) |
| PA7 bcrypt-cost-10 | api | the password hash of `POST /api/auth/join` uses cost 10 | join (database, `bcrypt-cost`) |
| PA8 guard-308 | api | the middleware redirects with 308 instead of 307 | guard |
| PA9 body-parser-off | api | `pages/api/teams/index.ts` exports `config = { api: { bodyParser: false } }` | teams (`POST` sees no body) |
| PA10 session-max-age-1-day | api | NextAuth `session.maxAge` set to one day | predicted **missed**: the cookie comparison reads whether an expiry is present, not its date |
| PW1 page-session-lost | web | the new server-component helper returns no session | `account` (and the pages that read it) |
| PW2 server-access-check-dropped | web | the audit-logs page skips `throwIfNotAllowed` on the server | `audit-logs-member-denied` |
| PW3 members-reversed | web | `GET /api/teams/[slug]/members` answers the members in reverse order | `team-members` |
| PW4 team-name-dropped | web | `GET /api/teams/[slug]` answers the team without `name` | `team-settings`, `dashboard-redirect` |
| PW5 toaster-dropped | web | the root layout leaves out `<Toaster />` | `account-name-saved`, `team-invite-sent`, `join-existing-email` |
| PW6 login-error-query-ignored | web | the login page stops reading `?error=` | none (no state opens `?error=`): predicted **missed** |

## Amendments

<!-- Empty until the variant starts. Each change after that: date, what changed, why. Never change a criterion to fit a result. -->
