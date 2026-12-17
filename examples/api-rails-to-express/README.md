# Example: Ruby China (Rails 8) to Express, API mode

An Express 5 (Node 22, TypeScript, node-postgres, PostgreSQL) port of the JSON API of
[ruby-china/ruby-china](https://github.com/ruby-china/ruby-china) (MIT, commit `0bad08a`, Rails 8.0.3, Ruby 3.4,
Doorkeeper, Devise), written by an agent following the [`rails-to-express` pack](../../packs/rails-to-express) and
checked with `rwa prove api`. Run on 17 Dec 2026 on a Linux box with Docker. The port covers `/api/v3/*`
and `POST /oauth/token`; the web pages, uploads and WebSocket are not ported.

| | |
|---|---|
| requests per run | 818 (277 written for this application, 541 generated probes) |
| items passing | 925 of 925 (818 requests, 99 endpoint access rows, 8 database tables) |
| counted findings | 0 high, 0 medium, 0 low; no waiver was needed |
| noise floor | Rails differs from itself on 0 of 818 requests |
| compared | responses, 8 logical DB tables, access matrix (anonymous, a second user, as written) with isolated write trials |

Board: [report.html](results/rails-vs-express/report.html). Agent file: [findings.json](results/rails-vs-express/findings.json).
Decisions: [port/MAPPING.md](port/MAPPING.md). Fixture patches of the original: [patches/README.md](patches/README.md).
Unit tests (no database): `cd port && npm ci && npm test`.

## Why this application

The earlier search for a Rails RealWorld application found none with a permissive licence and a real REST backend. Ruby
China is a forum with real usage, MIT licensed (the licence file is in the repository at the pinned commit), Rails 8,
PostgreSQL and Redis, a JSON API of dozens of endpoints with pagination, validations, OAuth tokens, abilities
(CanCan) and callbacks. It runs in Docker with no paid service. The candidates that were checked and why they were not
used are in [../../packs/rails-to-express/examples/README.md](../../packs/rails-to-express/examples/README.md).

## What the corpus found while the port was written

Each of these was a real difference caught by the replay, then copied from the original: the `POST /topics/:id` route is an
update; routes whose action does not exist answer the public 404 page; an invalid JSON body is a 400 only after the
before filters ran, so a revoked token gets a 401 first; `doorkeeper_authorize!` inside `POST /topics/:id/replies` renders a
401 but the action continues and ends as a 500; the password grant counts a sign in before it checks the client; jbuilder
omits keys whose block yields nothing; Markdown keeps a single newline as a newline.

## Residuals, honestly

- No finding is open and no waiver exists. That is a statement about this corpus: 277 requests written by the agent
  plus generic probes. The probes found no difference, which is a result, not a guarantee.
- The Markdown renderer is a subset (D7, D14): no headings, lists, tables, block quotes, images, fenced blocks with a
  language, attributes on raw HTML, Twemoji, video embeds. The corpus stays inside the subset on purpose, so a body outside
  it would differ.
- Not measured: Devise mails, the search index, ActionCable, uploads, `HEAD`, CORS, ETag and cache headers, concurrency, timing.
- Two fixture patches change the original (inline jobs instead of Sidekiq, a stable topic order, see
  [patches/README.md](patches/README.md)). The port needs `RWA_STRICT_ACTIVE_MARK=1` to match the second one.
- One corpus, one pair, JSON only. The original runs with `RAILS_ENV=production` in a throw-away
  container on one host, not as a deployment. A full run takes about 50 minutes on the Linux box.

## Planted defects

[planted/](planted) holds four small patches against the port (a topic deleted without the owner check, a reply hard
deleted, a JSON time without milliseconds, a user allowed to like their own topic). `PLANT=<names> rig/rig.sh build-new`
seeds them into the port image. `rig/mutants.json` holds 15 defects for the shared runner; the caught and missed table with the reason for each miss is in [results/planted-bugs/NOTE.md](results/planted-bugs/NOTE.md).

## Reproduce

From the repository root, with Docker (the Rails application is cloned at its pinned commit):

```bash
npm ci && npm run build
scripts/api-proof/run.sh examples/api-rails-to-express out
```

Ports: Rails 18231, Express 18232, PostgreSQL 15231, containers `rwa-re-*`. The contract is in
[docs/api-proofs.md](../../docs/api-proofs.md). Planted defects: build with `PLANT=...`, then
`rwa prove api --config planted-bugs.api.json` (with `PAIR_DIR` and `RIG_DIR` set as `scripts/api-proof/run.sh` does).
