---
name: rewrite-anything-laravel-to-go
description: Port a Laravel JSON API (form requests, Eloquent, API resources, a token guard, events and mail) to Go with net/http and database/sql one route at a time, and check every response, database row, mail, webhook and permission against the original with `rwa prove api`. Use when asked to rewrite, migrate or port a Laravel or PHP backend (or some of its routes) to Go.
---

# Laravel to Go

You port a running Laravel service to Go. The original keeps running as the reference; `rwa prove api` replays one
request corpus against both and compares status, headers, body, database rows, side effects (mail and webhooks) and
the permission matrix. A route is done when the same requests return the same responses from both services, the rows
and side effects are the same, and the access matrix shows no new open door.

Status: experimental until a hosted CI run of the proof is on the ledger (see `proof/README.md`). The pre-registration
is in `proof/PREREG.md`; the rules of this pack follow from its port log.

## Guardrails

- Do not change the original service. It is the reference.
- Commit `proof/PREREG.md` before any port file.
- Write each validator decision and message from Laravel's source at the pinned version, never from memory.
- Keep the original's tables, its unordered relations and its missing transactions.
- Listeners on the `sync` queue run inside the request after the write; a failure is the 500 answer.

## Method

1. **Inventory.** `routes/api.php`, `app/Http/Kernel.php`, the controllers, form requests, resources, policies, the
   guard, `app/Exceptions/Handler.php`, the listeners and mailables.
2. **Run the original once** from its pinned commit on its own PHP version with its own database, and log its SQL.
3. **Scaffold the Go service**: the front handler and the exception handler's answers, the input and validator, the
   guard, the schema, the side effects, the Dockerfile.
4. **Port one route** in the original's order: guard, form request, lookup, policy, writes, events, resource.
5. **Compare.** `npx rewrite-anything prove api --config <config>`, with the mail and HTTP sinks on.
6. **Report.** Keep the report, the board, the port log and the defect table with the port.

## Rules in this pack

Ids are short; the full id is `laravel-to-go/<id>`. Every file below starts with front matter (`when`, `level`,
`check`, `evidence`) and every rule has an id; see `docs/rules/STYLE.md`.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (3) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (4) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (4) |
| [mappings/auth.md](mappings/auth.md) | port, fix | auth | `auth.*` (7) |
| [mappings/data.md](mappings/data.md) | scaffold, port, fix | data, query | `data.*` (9) |
| [mappings/effects.md](mappings/effects.md) | port, fix | effects | `effects.*` (5) |
| [mappings/headers.md](mappings/headers.md) | port, fix | global, headers | `headers.*` (3) |
| [mappings/json.md](mappings/json.md) | port, fix | global, requests, validation | `json.*` (6) |
| [mappings/routing.md](mappings/routing.md) | scaffold, port, fix | global, routing, errors | `routing.*` (7) |
| [mappings/validation.md](mappings/validation.md) | port, fix | handlers, validation | `valid.*` (10) |
