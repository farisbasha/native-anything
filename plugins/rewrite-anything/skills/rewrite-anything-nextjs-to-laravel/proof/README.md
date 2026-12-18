# Proof: saas-starter, full-stack Next.js to Laravel

Experimental. One application: [nextjs/saas-starter](https://github.com/nextjs/saas-starter) at `6e33e58b` (MIT), untouched, ported
to Laravel 12 + Inertia 2 + React 19 ([port](../../../examples/api-nextjs-to-laravel/port)). Pre-registered in
[docs/nextjs-to-laravel.md](../../../docs/nextjs-to-laravel.md), with its deviations listed there. The pack's status comes from the
proof ledger and needs both surfaces (web and api) to pass.

## Known difference (ledger run 50351089971, 18 Dec 2026: 5 of 47, fail)

The committed report is a copy of ledger run 50351089971 from `main` under the response-header comparison of #502. Its
findings are the cache headers each framework sets on its own: the Next.js original's `Vary` lists its router headers
(`rsc`, `next-router-*`; issue [#638](https://github.com/farisbasha/rewrite-anything/issues/638)) and its server actions answer
`Cache-Control: no-cache, no-store, max-age=0, must-revalidate`, while Laravel with Inertia sends `Vary: X-Inertia` and Symfony's
default `Cache-Control: no-cache, private`. Copying Next.js's values into Laravel would claim RSC variants that do not exist,
so the port keeps Laravel's and the pack stays `experimental` until that difference is handled as a framework difference.

Checked on 19 Dec 2026 (issue [#638](https://github.com/farisbasha/rewrite-anything/issues/638)): only the `Vary` part is imposed.
Symfony's `ResponseHeaderBag` (http-foundation 7.3) adds `no-cache, private` when a response sets no `Cache-Control` and appends
`, private` to a value without `public`, `private` or `s-maxage`, but `remove('Cache-Control')` takes the header away. So the
answers where Next.js sends none (API routes, middleware redirects: 14 findings) and the action redirects where it sends
`max-age=0, must-revalidate, no-cache, no-store, private` (5) can be matched by the port; the action answers with the same value
without `private` (23) cannot through the header bag. That is an open port item, not yet done.

## Hosted runs

Every hosted run, in order, numbers as they came. The first complete run of each proof is kept in this folder as it is.

| Run | Proof | Commit | Result | What it found |
|---|---|---|---|---|
| 49997693966 | web | `d18cba73` | no report | the original's image did not build (corepack took pnpm 12; port log 17) |
| 50005983843 | web | `085119c1` | **36 of 38**, noise floor 0 px ([first-hosted-web](first-hosted-web)) | `guard-signed-out` at both viewports: the port's redirect went to `localhost:3000` (port log 21) |
| 50005989381 | API | `085119c1` | **42 of 47 items** (37 of 42 requests, 5 of 5 tables), noise 0 of 42 ([first-hosted-api](first-hosted-api)) | middleware redirect URLs and the external action redirect (port log 18, 19) |
| 50010523972 | API | `0f36d3d9` | 41 of 47 items ([second-hosted-api](second-hosted-api)) | the redirect fix was half wrong (port log 20) |
| 50013442912 | API | `86f16022` | **47 of 47 items: 42 of 42 requests, 5 of 5 tables, noise 0 of 42**, Set-Cookie comparison on ([results](../../../examples/api-nextjs-to-laravel/results)) | |
| 50014421280 | web | `4f75f2af` | **38 of 38** (19 states x 2 viewports; pixel, structure and console checks), noise floor 0 px ([results](results)) | |
| 50015734284 | API defects | `2c145a49` | no defect ran | the shared runner looks under `port/src/` (issue 380) |
| 50017060241 | API defects | `a1c669db` | **9 of 10 caught**, baseline clean, A7 missed as predicted ([mutants.json](../../../examples/api-nextjs-to-laravel/results/mutants.json)) | same table as the local run |

| 50033995357 | API, **ledger** (`main`, `9402ed90`) | `9402ed90` | **47 of 47 items**, noise 0 of 42: attested pass | |
| 50033988775 | web, **ledger** (`main`, `9402ed90`) | `9402ed90` | **37 of 38**: attested fail | `home-signed-in` at one viewport, the terminal animation captured mid-way (port log 22) |

| 50039283988 | web (#406: home states wait 4000 ms; with #402's patched lockfile) | `7cc52704` | **38 of 38** | |
| 50043751996 | API, **ledger** (`main`) | `cf64d0da` | **47 of 47 items**, noise 0 of 42: attested pass | the port changed with #402, so the API proof ran again |
| 50043742475 | web, **ledger** (`main`) | `cf64d0da` | **38 of 38**, but **not recorded** | the publish run failed at attestation: since #405 the entry folder ends in the application name and the workflow's file pattern misses it (issue 413) |

The ledger takes a run from `main` only. It holds the API pass of `cf64d0da` and the web failure of `9402ed90`; the web pass of `cf64d0da`
is not in it until issue 413 is fixed and the web proof is dispatched again. Until then the pack is `experimental`.

## Local runs (this Mac, not the ledger)

| Check | Result | File |
|---|---|---|
| Schema, `pg_dump --schema-only` of both databases | identical | [data-and-schema.md](../mappings/data-and-schema.md) |
| Web, 19 states x 2 viewports, original captured twice, reset before every run | 38 of 38 pass structure and pixels; noise floor 0 px at both viewports | [local-web-baseline.txt](local-web-baseline.txt) |
| API, 42 requests, noise run 1, Set-Cookie comparison on | 46 of 47 items, noise 0 of 42 (with pull request 358); the one left is the checkout action, which reached the real Stripe on this Mac | [local-api-defects.txt](local-api-defects.txt) (baseline line) |

## Planted defects

Pages, each defect alone in the port, judged on the states where it is visible, both viewports, budget = the original's noise floor:

| Defect | Caught | Desktop (pixel, structure) | Phone (pixel, structure) | Reason for a miss |
|---|---|---|---|---|
| W1 heading "Team settings" | yes | fail, fail | fail, fail | |
| W2 invite button orange-600 | yes | fail, fail | pass, pass | on the phone the button is below the first screen, which the capture does not see |
| W3 pricing card padding | yes | fail, fail | fail, fail | |
| W4 "Deploy your own" removed | yes | fail, fail | fail, fail | |
| W5 hours ago off by one | yes | fail, fail | fail, fail | |
| W6 sign-in error hidden | yes | fail, fail | fail, fail | |
| W7 members reversed | yes | fail, fail | fail, fail | |
| W8 heading weight 400 | yes | fail, pass | fail, pass | the structure check does not compare font weight; the pixels do |
| W9 sidebar breakpoint lg to md | **no** | pass, pass | pass, pass | predicted: neither viewport (384, 1280) is between 768 and 1023, where md and lg differ |

8 of 9 caught. Endpoints, each defect alone, `rwa prove api --no-probes --noise-runs 0`:

| Defect | Caught | Reason for a miss |
|---|---|---|
| A1 `/api/user` without `passwordHash` | yes | |
| A2 sign-in error reworded | yes | |
| A3 team named without `'s` | yes | |
| A4 Origin check removed | yes | |
| A5 second pending invitation | yes | |
| A6 password change not logged | yes | |
| A7 session lasts a week | **no** | predicted: the Set-Cookie comparison compares the attribute set, not the expiry date, and no request reads the expiry back |
| A8 hard delete | yes | |
| A9 remove member "fixed" | yes | |
| A10 guard to `/login` | yes | |

9 of 10 caught locally, and the same 9 of 10 on the hosted runner (run 50017060241: every defect behaved as predicted).

## Not covered

The HTML the server sends (the port renders pages in the browser with Inertia; the web proof compares the settled screen), the part of a
page below the first screen, Stripe-hosted checkout and billing pages, the webhook with a valid signature, hover, focus, scrolling,
animation after the first frame, other browsers, viewports between 384 and 1280 px, load and concurrency.
