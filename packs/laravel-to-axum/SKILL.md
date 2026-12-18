---
name: rewrite-anything-laravel-to-axum
description: Port a Laravel JSON API (form requests, Eloquent, API resources, a token guard, events and mail) to Rust with Axum, Tokio and sqlx one route at a time, and check every response, database row, mail, webhook and permission against the original with `rwa prove api`. Use when asked to rewrite, migrate or port a Laravel or PHP backend (or some of its routes) to Rust, Axum or Tokio.
---

# Laravel to Axum

You port a running Laravel service to Rust with Axum. The original keeps running as the reference; `rwa prove api`
replays one request corpus against both and compares status, headers, body, database rows, side effects (mail and
webhooks) and the permission matrix. A route is done when the same requests return the same responses from both
services, the rows and side effects are the same, and the access matrix shows no new open door.

Status: experimental until a hosted CI run of the proof is on the ledger (see `proof/README.md`). The proof here was
measured on one pair (the Laravel RealWorld backend with mail and webhook side effects, PostgreSQL, 19 routes). It
does not cover content negotiation without `Accept: application/json`, rate limits, uploads, queues on a real driver,
MySQL or performance.

## Guardrails

- Do not change the original service. It is the reference.
- Commit `proof/PREREG.md` before any port file.
- The validator does not run in the port: write each decision and message from Laravel's source at the pinned version
  and the recorded answers, never from memory or another port (`valid.*`).
- Keep the original's tables, its unordered relations and its missing transactions (`data.*`).
- Listeners on the `sync` queue run inside the request after the write; a failure is the 500 answer (`effects.*`).

## How to work

The rewrite-anything kernel (K1 to K10) applies: the proof decides, a person decides waivers.
Don't: edit the original, a tolerance or a waiver to get a pass (K2, K4).

1. **Inventory.** `routes/api.php`, `app/Http/Kernel.php`, the controllers, form requests, resources, policies, the
   guard, `app/Exceptions/Handler.php`, the listeners and mailables (`pre-port.*`).
2. **Run the original** from its pinned commit on its own PHP version with its own database, keep its recorded
   answers, and log its SQL once.
3. **Scaffold**: the front layer and the exception handler's answers (`routing.*`), the input and validator
   (`valid.*`), the guard (`auth.*`), the schema (`data.*`), the side effects (`effects.*`), the Dockerfile
   (`stacks/rust` `setup.07`).
4. **Port one route** in the original's order (`per-unit.*`).
5. **Compare.** `npx rewrite-anything prove api --config <config>`, with the mail and HTTP sinks on.
6. **Plant defects** one at a time and expect a finding; give every miss a reason (`proof/DEFECTS.md`).
7. **Report.** Keep the report, the board, the port log and the defect table with the port.

## Rules in this pack

Ids are short; the full id is `laravel-to-axum/<id>`.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (6) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (5) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (7) |
| [mappings/auth.md](mappings/auth.md) | port, fix | auth | `auth.*` (6) |
| [mappings/data.md](mappings/data.md) | scaffold, port, fix | data, query | `data.*` (9) |
| [mappings/effects.md](mappings/effects.md) | port, fix | effects | `effects.*` (4) |
| [mappings/routing.md](mappings/routing.md) | scaffold, port, fix | global, routing, errors | `routing.*` (7) |
| [mappings/validation.md](mappings/validation.md) | port, fix | handlers, validation | `valid.*` (10) |

## Where to run it

Run the proof in containers on a CI runner or a throw-away host, not against production: the corpus writes, deletes
and sends mail. `docs/api-proofs.md` in the rewrite-anything repository describes the hosted workflow.
