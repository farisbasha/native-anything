---
name: rewrite-anything-rails-to-go
description: Port a Ruby on Rails JSON API (Doorkeeper, Devise, CanCan abilities, jbuilder views, ActiveRecord callbacks) to Go with net/http and database/sql one route at a time, and check every response, header, database row and permission against the original with `rwa prove api`. Use when asked to rewrite, migrate or port a Rails or Ruby backend (or some of its endpoints) to Go.
---

# Ruby on Rails to Go

You port a running Rails API to Go. The original keeps running as the reference; `rwa prove api` replays one request
corpus against both and compares status, headers, body, database rows and the permission matrix. A route is done when
the same requests return the same responses from both services, the rows are the same, and the access matrix shows no
new open door.

Status: experimental until a hosted CI run of the proof is on the ledger (see `proof/README.md`). The pre-registration
is in `proof/PREREG.md`; the rules of this pack follow from its port log. Read `packs/rails-to-express` and
`packs/rails-to-axum` too: they hold the Rails knowledge of the same original.

## Guardrails

- Do not change the original service. It is the reference.
- Commit `proof/PREREG.md` before any port file.
- Keep the original's route table, its filter order and its `rescue_from` answers; one front handler dispatches.
- Run the callbacks and inline jobs as SQL in the order the models run them, with the same counter columns.
- Write the headers of each Rack layer the answer passed (`mappings/headers.md`).

## Method

1. **Inventory.** `bin/rails routes`, `app/controllers/api/**`, `app/models/ability.rb`, the jbuilder views and their
   `json.cache!` keys, the models' callbacks and concerns, `config/initializers` (Doorkeeper, Devise, rack-cors,
   session store).
2. **Run the original once** from its pinned commit in production mode with its own PostgreSQL and Redis.
3. **Scaffold the Go service**: the front handler and route table, lazy params, the error answers, the schema, the
   header layers, the Dockerfile.
4. **Port one action** in the original's order: before actions, `requires!` and `optional!`, the lookup, the ability,
   the writes and callbacks, the view.
5. **Compare.** `npx rewrite-anything prove api --config <config>`.
6. **Report.** Keep the report, the board, the port log and the defect table with the port.

## Rules in this pack

Ids are short; the full id is `rails-to-go/<id>`. Every file below starts with front matter (`when`, `level`,
`check`, `evidence`) and every rule has an id; see `docs/rules/STYLE.md`.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (4) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (4) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (3) |
| [mappings/auth.md](mappings/auth.md) | port, fix | auth | `auth.*` (3) |
| [mappings/data.md](mappings/data.md) | scaffold, port, fix | data, query | `data.*` (5) |
| [mappings/headers.md](mappings/headers.md) | port, fix | global, headers | `headers.*` (3) |
| [mappings/json.md](mappings/json.md) | port, fix | global, requests, render | `json.*` (5) |
| [mappings/markdown.md](mappings/markdown.md) | port, fix | render, markdown | `markdown.*` (2) |
| [mappings/render.md](mappings/render.md) | port, fix | render, cache | `render.*` (2) |
| [mappings/routing.md](mappings/routing.md) | scaffold, port, fix | global, routing, errors | `routing.*` (5) |
