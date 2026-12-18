# Full-stack Next.js to Laravel

Experimental. This page holds the design of the `nextjs-to-laravel` pack and the pre-registration of its first application, written
on 17 December 2026 **before any line of the port existed** (merged in pull request 315); the deviations found while porting are listed
at the end, below it. The port and its numbers: [packs/nextjs-to-laravel/proof/README.md](../packs/nextjs-to-laravel/proof/README.md).

## What the pack is for

A Next.js App Router application is a frontend and a backend in one: pages, layouts, server components that read the database, server
actions behind forms, route handlers under `app/api`, middleware and a session cookie. The pack ports **all of it** into one Laravel
application and proves both halves with the judges that already exist:

| Part of the application | Proven by | What is compared |
|---|---|---|
| Pages, layouts, client components, form screens after a submit | [web proof](web-proofs.md) (`rwa web capture` / `rwa web compare`) | per state and viewport: structure, and pixels at the noise floor of the original |
| Route handlers (`app/api/**/route.ts`) | [API proof](api-proofs.md) (`rwa prove api`) | status, content type, `location`, JSON body, database rows after each request |
| Server actions (every form submission) | API proof, with per-side requests (`sides`) | status, the action's return value (the Flight body of the original decoded), redirect target, database rows |
| Middleware guards and the session cookie | API proof (status, `location`) and web proof (the screen a signed-out visitor ends on) | |

No new judge. Two gaps of the web proof are closed with configuration, not with a new comparator (see "How one proof run starts both
applications").

## Design

### Target stack: two shapes, one pack

| Original | Target | Why |
|---|---|---|
| Mostly server-rendered: server components render the data, few `'use client'` files, forms work without JavaScript | **Laravel 12 + Blade + Vite**, the same CSS build (Tailwind config and global CSS copied) | the HTML comes from the server in both; Blade components replace server components one to one |
| Client-heavy: `'use client'` pages, SWR or React Query, `useActionState` forms, forms rendered only in the browser | **Laravel 12 + Inertia 2 + React 19 + Vite**, the original's React components reused | rewriting client components in Blade changes the screens for no gain; the components move as they are, only their data source changes |

The first application (below) is client-heavy: every dashboard page is `'use client'` and reads `/api/user` and `/api/team` with SWR,
and the sign-in form is not in the server's HTML at all (Suspense around `useSearchParams` with partial prerendering). So the first proof
uses **Inertia + React**; the Blade shape is documented in the pack and stays unproven until a server-rendered application is ported.

### How the parts map

| Next.js | Laravel | Pitfall to carry into a rule |
|---|---|---|
| `app/**/page.tsx` folders, route groups `(name)` | `routes/web.php`, one route per page, `Inertia::render('<Page>', $props)` | route groups add no path segment; `not-found.tsx` becomes the fallback route with status 404 |
| `layout.tsx` (nested) | Inertia persistent layouts (React), root layout = `resources/views/app.blade.php` | the root `<html>` classes and font class move to the Blade root view |
| Server component that fetches (Stripe, database) | controller method that computes the props | dates and relative times use the server clock on both sides |
| Client component with SWR on a route handler | the same component, the same URL served by a Laravel route | the JSON shape is the contract: keep keys, nulls and order |
| Server action (`'use server'`) + `useActionState` | `POST` route on the page's own path, controller + validator, answering the action's return value as JSON; the component keeps `useActionState` with a small client function that posts the form | Zod returns only the **first** error message; Laravel returns all: keep the first, with Zod's wording |
| `redirect()` inside an action | `303` with the target, and the client function navigates | the original answers `303` with `x-action-redirect: <path>;push`, not `Location` |
| Next.js action CSRF check (`Origin` must match `Host`) | a middleware with the same rule | Laravel's token CSRF adds `XSRF-TOKEN` and `laravel_session` cookies to every response; the original sets neither |
| `route.ts` handlers | `routes/web.php` routes under `/api` without the session middleware group | `Response.json(null)` is the body `null`, status 200 |
| `middleware.ts` (matcher, cookie refresh on `GET`) | a global middleware with the same matcher | the original re-signs the session cookie on every page `GET` |
| Session: JWT (HS256, `jose`) in the cookie `session` | the same JWT with the same secret (users stay signed in across the switch), cookie excluded from `EncryptCookies` | `Secure; HttpOnly; SameSite=lax`, expiry one day |
| `bcryptjs` hashes (`$2b$`) | `password_verify` | `Hash::check` with verification on rejects `$2b$` (`password_get_info` says `unknown`); measured with PHP 8.3 |
| Drizzle schema + SQL migrations | Laravel migrations producing the **same** schema | checked with `pg_dump --schema-only` of both databases, the `migrations` table aside |
| `process.env` | `.env` / `config()` | the same variable names where the value is shared (secret, Stripe key, base URL) |
| `next/font/google` | the same font files and `@font-face` rules, including the fallback face with the metric overrides | a different fallback face moves every line of text until the font loads |

### How one proof run starts both applications

Both proofs use one rig (`rig/rig.sh`, the API proof contract) that builds the original from its pinned commit and the port from its
folder as two Docker images, each with its own PostgreSQL, loaded from **one** SQL dump. The dump is made once from the original's own
migration and seed script and committed; nobody re-seeds per side (bcrypt salts are random).

- **API proof:** unchanged contract. `rig.sh reset old|new` reloads the dump before each pass.
- **Web proof, two additions to `web-proof.json`** (generic, optional, the workflows stay as they are):
  - `originalServer: { "script", "port" }`, the twin of `portServer`: the original is captured at a running server instead of a static
    folder. Today `capture.sh` starts a server only for the port.
  - `reset: "<script>"`, run as `<script> original|port` before every capture run (`a`, `b` and each retry). Without it a state that
    writes (a sign-in writes an activity row) makes the second capture differ from the first: measured on the original, the activity
    page grew from 41 to 51 elements between two runs.
- The original needs Stripe at build time (the pricing page is prerendered from `prices.list`). A mock Stripe server is reached through a
  Docker network alias and an extra CA certificate (`NODE_EXTRA_CA_CERTS`); the original's source is not edited. Measured: the pinned
  commit builds and serves with it.

## Pre-registration: the first application

### Application

- [nextjs/saas-starter](https://github.com/nextjs/saas-starter), pinned at `6e33e58b1e553a41fe22e6b941a7229a002de361` (11 December 2025).
  MIT (licence file read). About 16,000 stars, the starter Vercel links from its templates. Next.js `15.6.0-canary.59` (App Router,
  partial prerendering on), React 19.1, Drizzle ORM with PostgreSQL, a JWT session cookie, bcrypt, Stripe, Tailwind 4, shadcn/ui
  components, SWR.
- **No source edit.** Build and run take environment variables only; Stripe is the mock described above.
- Considered and not taken: `vercel/next-learn` (`dashboard/final-example`, MIT): server-rendered and a good Blade candidate, but no ORM,
  no sign-up and only two route handlers (`/seed`, `/query`), so it exercises less of the pack. It stays the candidate for the Blade
  shape. No other application was built, captured or ported; this is the first one tried.

What it exercises: pages with route groups and nested layouts, server components that fetch (Stripe, database), client pages with SWR,
nine server actions through `useActionState`, four route handlers, middleware with a cookie refresh, sign-up, sign-in, sign-out,
account deletion (soft), team invitations, an activity log, Drizzle migrations.

### Seed (both sides)

The original's migration (`lib/db/migrations/0000_soft_the_anarchist.sql`) and its seed script (`test@test.com` / `admin123`, "Test
Team", owner), dumped once. Added to the dump, the same on both sides: a second member `member@test.com` in "Test Team", one pending
invitation, and five activity rows dated relative to the reset time (`now() - interval ...`) so relative times read the same on any day.

### States (web proof): first viewport, phone 384 x 762 and desktop 1280 x 900

19 states, 38 results. Every state starts in a fresh browser. "Signed in" = the state types `test@test.com` / `admin123` into the
sign-in form and submits it first. The original captured twice with five of these states (home, pricing, sign-in, dashboard-team,
activity) at desktop size: 0 px between the two runs.

| State | Reached by |
|---|---|
| home | page load `/` |
| pricing | page load `/pricing`: two plans from Stripe (server component) |
| sign-in | page load `/sign-in` |
| sign-up | page load `/sign-up` |
| sign-in-error | wrong password submitted: the action's error under the form |
| sign-up-error | an existing email submitted |
| guard-signed-out | page load `/dashboard` without a session: ends on the sign-in page |
| dashboard-team | signed in: subscription card, two members, invite form |
| dashboard-general | signed in, `/dashboard/general` |
| dashboard-activity | signed in, `/dashboard/activity`: seeded rows and the sign-in just made, relative times |
| dashboard-security | signed in, `/dashboard/security` |
| invite-sent | signed in, invite a new email as member: success message |
| invite-duplicate | signed in, invite the email of the pending invitation: error message |
| general-saved | signed in, change the name on `/dashboard/general`: success message |
| password-wrong | signed in, wrong current password on `/dashboard/security`: error message |
| user-menu | signed in, the avatar menu opened |
| home-signed-in | signed in, then `/`: header with the avatar instead of "Sign Up" |
| signed-out | signed in, avatar menu, "Sign out": ends on the home page signed out |
| not-found | page load of an unknown path |

### Requests (API proof)

One ordered list, replayed against both sides after `reset`. Server actions are sent to the original as the browser does (`Next-Action`
header, the action id read from the build's manifest by the rig, multipart body) and to the port as its form posts (`sides`). 43
requests:

| Area | Requests |
|---|---|
| route handlers | `GET /api/user` and `GET /api/team` signed out, signed in, and with a garbage cookie; `GET /api/stripe/checkout` without and with an unknown `session_id`; `POST /api/stripe/webhook` without a signature |
| guards | `GET /dashboard`, `/dashboard/general` signed out; `GET /dashboard` with a garbage cookie; an action posted to `/dashboard` signed out |
| `signIn` | success (cookie, activity row), wrong password, unknown email, invalid email, short password, a foreign `Origin` |
| `signUp` | success (user, team, member, two activity rows), existing email, invalid email, an invitation id that does not exist (the original creates the user before it checks: kept), the seeded invitation |
| `signOut` | signed in |
| `updateAccount` | success, empty name, invalid email |
| `updatePassword` | wrong current, same as current, confirmation differs, too short, success |
| `deleteAccount` | wrong password, success (soft delete, renamed email, cookie removed, redirect) |
| `inviteTeamMember` | success, pending invitation again, existing member, invalid role |
| `removeTeamMember` | any member: the original's schema expects a number from a form field and always answers "Expected number, received string": kept |
| `customerPortalAction` | a team without a Stripe customer: redirect to `/pricing` |
| `checkoutAction` | a price id: redirect to the URL the (mock) Stripe returns |

Compared: status, content type, `location` and `x-action-redirect`, the JSON body (the original's Flight body decoded), and after every
request the rows of `users`, `teams`, `team_members`, `activity_logs`, `invitations` by logical key (ids, timestamps, hashes and tokens
masked). The `Set-Cookie` comparison (pull request 279) is switched on if it is on `main` when the proof runs; otherwise cookie
attributes are listed as not compared.

### What counts

- A state passes when structure **and** replica pass at the default same-browser tolerances, pixel budget = the original's noise floor
  (0 px if clean). A request passes when it has no finding. `failOn: any` in both manifests.
- No waiver is planned. If one is needed it is added with its reason, listed here as a deviation, and the pack stays experimental.
- The port is written from the pack's files and the original's source only. The numbers of the **first** complete hosted run are kept
  as they are; every place where the pack was wrong or silent is logged and turned into a rule with its evidence. No change to a
  comparator, a tolerance, the flow or these lists after the port starts; a necessary change is reported as a deviation.
- A ledger run on `main` happens only when all 38 results and all 43 requests pass. Otherwise the numbers are reported as they are.

### Planted defects, named in advance

Each is applied alone to a correct port and must make its judge fail. Caught and missed, with the reason for each miss, will be listed.

| Pages (web proof) | API (API proof) |
|---|---|
| W1 "Team Settings" heading in another case | A1 `/api/user` stops returning `passwordHash` (a leak "fixed") |
| W2 primary button colour `orange-500` to `orange-600` | A2 the `signIn` error message reworded |
| W3 card padding on the pricing page changed | A3 `signUp` names the team without the `'s` |
| W4 the "Deploy your own" button removed from the home page | A4 the `Origin` check removed |
| W5 relative time off by one unit on the activity page | A5 the pending-invitation check skipped (a second row) |
| W6 the sign-in error not shown | A6 `updatePassword` writes no activity row |
| W7 team members in reverse order | A7 the session cookie lasts seven days instead of one |
| W8 heading font weight 400 instead of 500 | A8 `deleteAccount` deletes the row instead of the soft delete |
| W9 the dashboard sidebar breakpoint `lg` to `md` | A9 `removeTeamMember` "fixed" (the member is removed) |
| | A10 the signed-out guard redirects to `/login` |

### Planted defects added later (18 Dec 2026, written before their run)

Three more API defects, named with their predictions before any run of them, and one prediction changed because the
judge changed (issue 467: response headers and cookie lifetimes). The first ten keep their first results; a new run
under the changed judge is reported next to them, never in their place.

| Id | Defect | Predicted | Why | Result (hosted run 50294422233) |
|---|---|---|---|---|
| A11 | signing out deletes the `session` cookie without `Path=/` | caught | the Set-Cookie attribute set differs (`Path=/` missing) on the sign-out action | caught: 2 findings the clean port's run does not have (the sign-out `Set-Cookie` lacks `Path=/`) |
| A12 | `signIn` finds the user by email ignoring case | missed | every email this corpus signs in with is lower case and stored lower case; nothing tells the two lookups apart | missed, as predicted: no finding beyond the clean port's run |
| A13 | the middleware refreshes the session cookie for two days instead of one | missed (amended before its run: first written as caught) | the middleware re-signs only on a GET outside `/api` (the original's matcher), and every such GET in this corpus is anonymous or sends a garbage cookie: the request that would show the new lifetime is never sent | missed, as predicted: no finding beyond the clean port's run |
| A7 (prediction changed) | the session cookie and token last seven days instead of one | caught (was: missed) | the same lifetime comparison; the first run, before the judge change, missed it as predicted then | caught: 3 findings the clean port's run does not have (the `session` cookie lifetime, +10080 min against +1440 min, on sign-in and sign-up) |

How it ran: [hosted run](https://github.com/farisbasha/rewrite-anything/actions/runs/50294422233), `api-mutants.yml`
on branch `api-gaps/runs3` (the judge of issue 467 and the corpus of issue 468), `rwa prove api --no-probes --noise-runs 0`,
results in `examples/api-nextjs-to-laravel/results/mutants-2026-12-18.json`. The clean port's run is not green under this
judge (80 findings: the original's `Vary` lists Next.js router headers and its `Cache-Control` differs from Laravel's), so the
runner's own column marks every run caught, the clean one included. The table counts a defect as caught only through findings
whose id the clean port's run does not have (the rule of `defects-md.mjs --findings-dir`, applied by hand to the kept
`findings.json` of each run in the run's artifact).

### Not covered

Stripe-hosted checkout and the billing portal pages, the webhook with a valid signature (its timestamp must be fresh), email (the
original sends none), hover, focus, scrolling, animations after the first frame, other browsers, load and concurrency.

## Deviations and corrections (added after the pre-registration)

Written while porting. The state list, the request list, the comparators and their tolerances are as registered, apart from what is
listed here.

| What | Registered | Now | Why |
|---|---|---|---|
| Number of requests | 43 | 42 | The registered table adds up to 42 (9 + 4 + 6 + 5 + 1 + 3 + 5 + 2 + 4 + 1 + 1 + 1); "43" was a counting mistake. No request was dropped. |
| Reason for `reset` | "the activity page grew from 41 to 51 elements between two runs" | withdrawn | That measurement was mixed with a capture-timing race on streamed pages (`check.02` in the pack). The reason that stands: a state that invites a member shows "Invitation sent" in the first run and "already been sent" in the second. |
| Flow mechanics | not specified | every state waits 1000 ms after each page load; the avatar menu is opened with `press: Enter` on its trigger | the original's streamed pages reveal about 300 ms after load (`check.02`), and `click` does not open a Radix menu (`check.03`). The states themselves are unchanged. |
| Foreign `Origin` | the pre-registration did not say what the original answers | 500 with a Flight error row on every replay | one manual request while preparing showed 400; the replays never did |
| Judge | no change planned | the Flight decoder reads Next.js 15.6's redirect page payload (`{b, f, S}`) as `null` (pull request 358, merged) | without it four redirect-only actions differed between two runs of the original itself (noise 4 of 42, then 0 of 42) |
| Judge (18 Dec) | no change planned | response headers a client acts on and cookie lifetimes are compared for every API proof (issue 467, judge change) | a stricter judge for all API proofs, not a change made for this pack; the API defects were re-run under it and reported next to the first results |
| Waits on the home page | 1000 ms after each load | 4000 ms on `home`, `home-signed-in` and `signed-out` | the home page's terminal types one line every 500 ms with `setTimeout`, which the capture does not freeze. After 1000 ms the line it showed depended on timing: the ledger's web run on `main` (50033988775) failed `home-signed-in` at one viewport ("$" against "$ pnpm db:migrate"), 37 of 38. After 4000 ms the animation has ended on both sides. That run stays in the ledger as a failure. |
| Page defects | judged on the whole flow | judged on the states where each defect is visible (listed per defect in `mutants.json`) | a defect run of 19 states at two viewports takes about 20 minutes on the Mac; another state can only add failures, so the verdict "caught" is the same |
| Web proof `app` field | not registered | removed | `web-proof.json` named the application (`app: saas-starter`) although it is the pack's first one; an entry without `app` is the first application (docs/proof-ledger.md). The web pass of run 50053039493 was filed under a second application with no API proof, so the pack stayed `experimental`. Without the field, web and API entries are the same application. |
