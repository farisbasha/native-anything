# Example: saas-starter, full-stack Next.js to Laravel (endpoints and form submissions)

The route handlers, the server actions and the middleware of [nextjs/saas-starter](https://github.com/nextjs/saas-starter) (MIT,
`pins.env`) against its Laravel 12 port in [port/](port). The pages of the same port are proven by the web proof in
[packs/nextjs-to-laravel/examples/saas-starter](../../packs/nextjs-to-laravel/examples/saas-starter). Numbers:
[packs/nextjs-to-laravel/proof/README.md](../../packs/nextjs-to-laravel/proof/README.md).

| Original | Port | Requests | Database comparison | Set-Cookie |
|---|---|---|---|---|
| Next.js 15.6 canary, Drizzle, PostgreSQL 17, JWT cookie, Stripe | Laravel 12, PHP 8.4, Inertia 2, the same PostgreSQL schema | 42 (route handlers, guards, every server action with its errors), noise run 1 | users, teams, team_members, invitations, activity_logs by natural key after every request | on |

## What is in the folder

- `rig/`: the original and the port as Docker images, one PostgreSQL with a database per side loaded from `rig/seed.sql`, a Stripe
  test double (`rig/stripe-mock.mjs`) answering as `api.stripe.com` through a network alias. `rig.sh up` writes the server-action ids of
  the original's build into `work/vars.json`.
- `nextjs-vs-laravel.api.json`: each server action is sent to the original as the browser sends it (`Next-Action`, multipart, root
  part last) and to the port as its form post (`X-Action`), through per-side requests (`sides`).
- `rig/mutants.json`: the ten planted defects A1 to A10 of the pre-registration, and A11 to A13 added on 18 Dec 2026 before their run
  (docs/nextjs-to-laravel.md, "Planted defects added later").

## Reproduce

```bash
npm ci && npm run build
scripts/api-proof/run.sh examples/api-nextjs-to-laravel out
node scripts/api-proof/mutants.mjs examples/api-nextjs-to-laravel     # the planted defects
```

Linux with Docker. A first run builds both images (a few minutes); on a shared machine remove `rwa-nl-old` and `rwa-nl-new` afterwards.

## Limits

Stripe-hosted checkout and billing pages, the webhook with a valid signature (its signature needs a fresh timestamp), load and
concurrency. Until 18 Dec 2026 the expiry of a cookie was not compared, only whether it had one (planted defect A7, missed in the first
run); since then a cookie's `Expires` is compared as its lifetime from the response `Date` (issue 467).
