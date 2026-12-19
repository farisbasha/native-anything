# Proof: saas-starter-kit, Next.js Pages Router to App Router

Experimental. One application: [boxyhq/saas-starter-kit](https://github.com/boxyhq/saas-starter-kit) at `abc9b686` (Apache-2.0), built
unchanged from its pin, moved to the App Router in
[examples/api-nextjs-pages-to-app-router/port](../../../examples/api-nextjs-pages-to-app-router/port) (Next.js 15.5.14, React 19, route
handlers, layouts, server pages, i18next without next-i18next). Pre-registered in [PREREG.md](PREREG.md) (merged in #525, before the
port), with three dated amendments, all to the setup of both sides. The status comes from the proof ledger and needs both surfaces.

## Hosted runs

Every hosted run, in order, numbers as they came. The first five ran from the branch (previews); only a run from `main` enters the
ledger.

| Run | Proof | Result | What it found |
|---|---|---|---|
| 50207081851 | API | 343 of 350 items, noise 2 of 306 | NextAuth's plain-text errors got a Content-Type on the port (4 probes); a TypeError's text (port log 19, 20) |
| 50207086453 | web | **40 of 46**, noise floor 0 px | `/` sent to sign-in by the port's middleware (port log 21); the logo host hung, so timing decided 3 states (22) |
| 50215515481 | API | **348 of 350, 0 findings counted**, noise 2 of 306 ([results](../../../examples/api-nextjs-pages-to-app-router/results)) | the 2 items are the random `apiKey` secret, which differs between two runs of the original; masked since (amendment 2) |
| 50215519307 | web | **45 of 46**, noise floor 0 px ([results](results)) | `dashboard-redirect` on the phone: the route announcer (port log 24, `check.01`), left open |
| 50219293228 | API defects | 6 of 10 caught, baseline clean; A3 and A6 did not build, A2 missed for a setup reason | port log 25: Svix configured with the key "undefined", every team creation failed on both sides; fixed by amendment 3 |

| 50233845231 | API, **ledger** (`main`, after #561) | **350 of 350 items**, noise 0 of 306: attested pass ([results](../../../examples/api-nextjs-pages-to-app-router/results)) | |
| 50233848812 | web, **ledger** (`main`, after #561) | **45 of 46**, noise floor 0 px: attested fail ([results](results)) | the same open state: `dashboard-redirect` on the phone (route announcer, `check.01`) |

| 50249547268 | API, **ledger** (`main`, after #610) | **129 of 350**, 221 close, noise 0 of 306: attested fail | the header comparison of #502 (merged the same day) applies to every new run: `Content-Type` parameters (`charset=utf-8` from `res.json`, none from `NextResponse.json`, 201 results) and `Vary` (the App Router's `rsc, next-router-*` against `accept-encoding` or nothing, 221 results); no body, status or row differs |
| 50258986601 | API, **ledger** (after #623, charset fix) | 129 of 350: attested fail | `Vary` on 221 results; charset on 12 (the shared 405, fixed in #626) |
| 50265450846 | API, **ledger** (after #626) | **129 of 350**, 221 close, noise 0 of 306: attested fail | only `Vary`: the App Router's `rsc, next-router-*` (appended by Next.js to every App Router response) against `Accept-Encoding` (201) or none (20); open, `api.12` |

| 50403722492 | web, **ledger** (`main`, after #694) | **46 of 46**, noise floor 0 px: attested pass ([results](results)) | `dashboard-redirect` on the phone passes: since #694 the web element tree reads open shadow roots, so the App Router's route announcer is compared like the Pages Router's (`check.01` closed) |

The newest web ledger run passes (46 of 46); the newest API ledger run of the first application fails (`Vary`, `api.12`), so the pack, which needs both surfaces, stays `experimental`. The committed reports are
those of the latest ledger runs.

## Planted defects

Endpoints 8 of 10 caught with defect-specific evidence, pages 8 of 12 (control clean); details and every miss in [DEFECTS.md](DEFECTS.md).

## Known difference: Vary on every App Router response (issue #638)

Next.js 15.5 appends `Vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch` to every App Router
response, route handlers included, and a handler's own `Vary` is added to it, never replacing it. The Pages Router original
sends `Accept-Encoding` or no `Vary`. Caches act on `Vary`, so the judge compares it (#502) and makes no exception for a header
the framework imposes: the API proof fails on `Vary` alone (ledger run
[50265450846](https://github.com/farisbasha/rewrite-anything/actions/runs/50265450846); no body, status or row differs) and the
pack stays experimental. It stays so until Next.js lets a handler control `Vary`, or a separately pre-registered variant keeps
the API routes in `pages/api` ([issue #638](https://github.com/farisbasha/rewrite-anything/issues/638)).

## Second path: API routes kept in `pages/api` (application `saas-starter-kit-pages-api`)

Pre-registered in [PREREG-pages-api.md](PREREG-pages-api.md) (#677) before the variant existed; the port is
[examples/api-nextjs-pages-to-app-router-pages-api/port](../../../examples/api-nextjs-pages-to-app-router-pages-api/port) (#697): the
first path's pages and layouts, the original's 42 API routes in `pages/api` unchanged. Same original, corpus, flow, seed and checks.

| Run | Proof | Result | What it found |
|---|---|---|---|
| 50383055294 | API, preview (branch) | **372 of 372**, noise 0 of 328 | |
| 50390346095 | web, preview (branch) | 45 of 46, noise floor 0 px | `dashboard-redirect` on the phone (route announcer; before #694) |
| 50390352004 | API defects, preview | **10 of 10 caught**, baseline clean ([mutants.json](../../../examples/api-nextjs-pages-to-app-router-pages-api/results/mutants.json)) | PA10 was predicted missed and was caught: the comparison now reads the expiry (`Expires=+1440min` against `+20160min`) |
| 50402508715 | API, **ledger** (`main`) | **372 of 372**, noise 0 of 328: attested pass | |
| 50407698320 | web, **ledger** (`main`) | **45 of 46**: attested fail | `team-invite-sent` at desktop: the port was captured before midnight UTC and the original after it, so the invitation's expiry date (now + 7 days, from the server's clock) differed by a day; not a port difference, but recorded as it came |
| 50408822777 | web defects (`main`) | control clean; PW2, PW3, PW4 caught at both viewports, PW5 at one; PW6 missed as predicted; PW1 did not build | port log pages-api 6 (#750) |
| 50417490688 | API, **ledger** (`main`, after #722) | **372 of 372**, noise 0 of 328: attested pass ([results](../../../examples/api-nextjs-pages-to-app-router-pages-api/results)) | |
| 50417494496 | web, **ledger** (`main`, after #722) | **46 of 46**, noise floor 0 px: attested pass ([results](../examples/saas-starter-kit-pages-api/results)) | |
| 50423521024 | web defects (`main`, after #750) | control clean; PW2, PW3, PW4 caught at both viewports; PW5 and PW6 missed; **PW1 again did not build** | PW5 was caught at one state in the first run and not in this one: a flaky catch, not counted. PW1's cause is still unknown (the artifact keeps no build log); open |
| 50447879289 | web defects (`main`, after #763) | control clean; PW2, PW3, PW4 caught at both viewports; PW5, PW6 missed; PW1 did not build | the build log is now kept: a TypeScript error from the patch itself (port log pages-api 8); patch fixed |

Both surfaces of this application pass on the ledger: no `Vary` difference, because a `pages/api` route never reaches the App
Router's `setVaryHeader`. As pre-registered, the pack still stays `experimental`: `verified` needs the newest proof of every
application to pass, and the first application's API proof fails on `Vary` (main decided on #638 to keep comparing it literally).
What a team can take from this: moving the pages first and keeping `pages/api` is a path the judge can prove today; moving the API
routes to route handlers changes a response header every client's cache sees.

## Not covered

- Everything listed under "Not compared" in [PREREG.md](PREREG.md): OAuth, magic link, email verification, SAML SSO, directory sync,
  SCIM, the OAuth/OIDC endpoints of the embedded Jackson, Stripe, Svix webhooks (switched off on both sides, amendment 3), Retraced for
  an allowed user, Slack, Mixpanel, reCAPTCHA, Sentry, the `database` session strategy, dark mode, `HIDE_LANDING_PAGE=true`, response
  headers and the CSP, the server HTML of pages other than `landing`, below the first screen, hover, focus, animation, other browsers,
  viewports between 384 and 1280 px, load and concurrency, the document title.
- Learned while proving: the route announcer after a client navigation was compared only where it sits in the light DOM until #694 (`check.01`);
  the session expiry date (A10); the `apiKey` secret's value (masked; its presence and type are compared); the `/500` path (the App
  Router keeps it for its own error page, `layout.10`); `@retracedhq/logs-viewer`, which also inlines React 18's runtime, is never
  rendered by the proof.
- The invitation mail: in this setup the original's invitation request fails while sending the mail (500 on both sides), so the
  mail sink never compares an invitation mail (seen in defect run 50258991795, A6).
- Not ported exactly (port log 18): the invitation page's title, and `/teams/switch` no longer deleting the `pending-invite` cookie.
