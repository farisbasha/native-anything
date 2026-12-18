# Example: Ruby China (Rails 8) JSON API to Axum 0.8 (Rust)

A Rust port (Axum, Tokio, sqlx with PostgreSQL) of the JSON API of [ruby-china/ruby-china](https://github.com/ruby-china/ruby-china)
(MIT, commit `0bad08a`, Rails 8.0.3, Ruby 3.4, Doorkeeper, Devise, CanCan, jbuilder), proven by `rwa prove api` **in this
repository's CI on a GitHub-hosted ubuntu runner** against Ruby China itself. The port covers `/api/v3/*` and
`POST /oauth/token`; the web pages, uploads and WebSocket are not ported.

| | |
|---|---|
| requests per run | 818 (277 written for this application, imported from `examples/api-rails-to-express`, 541 generated probes) |
| items passing | 925 of 925 (818 requests, 99 endpoint access rows, 8 database tables) |
| counted findings | 0 high, 0 medium, 0 low; no waiver |
| noise floor | Rails differs from itself on 0 of 818 requests |
| compared | responses, 8 logical DB tables, access matrix (anonymous, a second user, as written) with isolated write trials |

Board: [results/report.html](results/report.html). Agent file: `results/findings.json`. They are the artifact of the
ledger run 50177817842 from `main` (ledger entry `rails-to-axum/2026-12-17-50177817842`); the branch run 50104492232
gave the same numbers. Pre-registration, port log and planted defects: [packs/rails-to-axum/proof](../../packs/rails-to-axum/proof).

## How the port was made

The Express port of the same original (`examples/api-rails-to-express`, 925 of 925) was the map and the original's
recorded answers the specification; Ruby China's API controllers, ability and jbuilder views were read at the pin to
check the port against the original. One Axum fallback handler walks the original's route table (`port/src/main.rs`,
`port/src/routes.rs`), rows travel as maps with typed binds (`port/src/db.rs`), the views keep jbuilder's keys and the
fragment cache's staleness (`port/src/views.rs`, `port/src/rails.rs`), and the callbacks and jobs run as SQL in their
order (`port/src/topics.rs`, `port/src/models.rs`). Ruby China does not run on the porting Mac, so the local loop used
the Express port as a stand-in; only the hosted run judges against Rails.

## Can the proof fail? Seeded defects

Sixteen planted Rust porting mistakes, one at a time against Ruby China (hosted runs 50111752527 and 50129542988): 15
caught, including three missing ability checks, a hard delete, JSON times without milliseconds, a lost key, a number
as a string, an off-by-one page and a leaked email. One missed, as predicted before the run: no topic in the corpus has
exactly five likes. Table: [packs/rails-to-axum/proof/DEFECTS.md](../../packs/rails-to-axum/proof/DEFECTS.md).

## Reproduce

In CI: Actions tab, workflow "API proof (hosted)", `pair` = `rails-to-axum`; planted defects: "API seeded defects
(hosted)", `pair` = `api-rails-to-axum` (split the table with `only`: one job holds about 14 defects). Locally, with
Docker (bash 4: run it on Linux):

```bash
npm ci && npm run build
scripts/api-proof/run.sh examples/api-rails-to-axum out
```

## Limits

Same as the Express port of this original: one corpus, JSON only, the Markdown subset, two fixture patches of the
original (inline jobs, a stable topic order; `patches/README.md`), `RWA_STRICT_ACTIVE_MARK=1`. Not measured: Devise
mails, the search index, ActionCable, uploads, `HEAD`, CORS, ETag, concurrency, timing. Nothing here says Axum is
faster or better than Rails.

The Axum port is MIT licensed like the original (`port/LICENSE-original`); `port/public/*.html` are the original's pages.
