# Proof: saas-starter, full-stack Next.js to Laravel

Experimental. One application: [nextjs/saas-starter](https://github.com/nextjs/saas-starter) at `6e33e58b` (MIT), untouched, ported
to Laravel 12 + Inertia 2 + React 19 ([port](../../../examples/api-nextjs-to-laravel/port)). Pre-registered in
[docs/nextjs-to-laravel.md](../../../docs/nextjs-to-laravel.md), with its deviations listed there. The pack's status comes from the
proof ledger and needs both surfaces (web and api) to pass.

## Hosted runs

HOSTED_RESULTS

## Local runs (this Mac, not the ledger)

| Check | Result | File |
|---|---|---|
| Schema, `pg_dump --schema-only` of both databases | identical | [data-and-schema.md](../mappings/data-and-schema.md) |
| Web, 19 states x 2 viewports, original captured twice, reset before every run | 38 of 38 pass structure and pixels; noise floor 0 px at both viewports | [local-web-baseline.txt](local-web-baseline.txt) |
| API, 42 requests, noise run 1, Set-Cookie comparison on | 46 of 47 items, noise 0 of 42 (with pull request 358); the one left is the checkout action, which reached the real Stripe on this Mac | [local-api-defects.txt](local-api-defects.txt) (baseline line) |

## Planted defects (local)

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

9 of 10 caught. Hosted re-runs of the API defects: `api-mutants.yml` with `pair: api-nextjs-to-laravel`.

## Not covered

The HTML the server sends (the port renders pages in the browser with Inertia; the web proof compares the settled screen), the part of a
page below the first screen, Stripe-hosted checkout and billing pages, the webhook with a valid signature, hover, focus, scrolling,
animation after the first frame, other browsers, viewports between 384 and 1280 px, load and concurrency.
