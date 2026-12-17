---
name: rewrite-anything-rails-to-axum
description: Port a Ruby on Rails JSON API (Doorkeeper or Devise auth, CanCan abilities, jbuilder views, ActiveRecord callbacks) to Rust with Axum, Tokio and sqlx one action at a time, and check every response, database row and permission against the original with `rwa prove api`. Use when asked to rewrite, migrate or port a Rails or Ruby backend (or some of its endpoints) to Rust, Axum or Tokio.
---

# Rails to Axum

You port a running Rails API to Rust with Axum. The original keeps running as the reference; `rwa prove api` replays
one request corpus against both and compares status, headers, body, database rows and the permission matrix. An
action is done when the same requests return the same responses from both services, the rows are the same, and the
access matrix shows no new open door.

Status: experimental until a hosted CI run of the proof is on the ledger (see `proof/README.md`). The proof here was
measured on one application (Ruby China's JSON API, PostgreSQL). It does not cover the web pages, uploads, WebSocket,
the search index, mails or performance.

## Guardrails

- Do not change the original service. It is the reference; the rig's two fixture patches are listed and small.
- Commit `proof/PREREG.md` before any port file.
- Read `packs/rails-to-express` for the Rails side (routes, callbacks, jbuilder, abilities, Doorkeeper, Markdown);
  this pack adds what changes in Rust.
- Keep the original's quirks: stale fragments, the double render, soft deletes that keep counters.
- A local run against a stand-in is never the evidence (`pre-port.04`).

## How to work

The rewrite-anything kernel (K1 to K10) applies: the proof decides, a person decides waivers.
Don't: edit the original, a tolerance or a waiver to get a pass (K2, K4).

1. **Inventory.** `config/routes.rb` (`rails routes`), the API controllers and their filters, `ability.rb`, the
   jbuilder views, the models' callbacks and the jobs (`pre-port.*`).
2. **Run the original** from its pinned commit with its seed, and keep its recorded answers.
3. **Scaffold**: the fallback dispatcher and the error enum (`routing.*`), rows and binds (`data.*`), views and the
   fragment cache (`render.*`), the Dockerfile (`stacks/rust` `setup.07`).
4. **Port one action** in the original's order (`per-unit.*`).
5. **Compare.** `npx rewrite-anything prove api --config <config>`.
6. **Plant defects** one at a time and expect a finding; give every miss a reason (`proof/DEFECTS.md`).
7. **Report.** Keep the report, the board, the port log and the defect table with the port.

## Rules in this pack

Ids are short; the full id is `rails-to-axum/<id>`.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (5) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (4) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (5) |
| [mappings/data.md](mappings/data.md) | scaffold, port, fix | data, query | `data.*` (5) |
| [mappings/markdown.md](mappings/markdown.md) | port, fix | resources | `markdown.*` (2) |
| [mappings/render.md](mappings/render.md) | port, fix | resources, data | `render.*` (4) |
| [mappings/routing.md](mappings/routing.md) | scaffold, port, fix | global, routing, errors | `routing.*` (6) |

## Where to run it

Run the proof in containers on a CI runner or a throw-away host, not against production: the corpus writes and
deletes. `docs/api-proofs.md` in the rewrite-anything repository describes the hosted workflow.
