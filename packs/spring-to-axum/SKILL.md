---
name: rewrite-anything-spring-to-axum
description: Port a Spring Boot (Java) REST backend to Rust with Axum, Tokio and sqlx one endpoint group at a time, and check every response, database row and permission against the original with `rwa prove api`. Use when asked to rewrite, migrate or port a Spring Boot, Spring MVC or Java service (or some of its endpoints) to Rust, Axum or Tokio.
---

# Spring Boot to Axum

You port a running Spring Boot service to Rust with Axum. The original keeps running as the reference; `rwa prove api`
replays one request corpus against both and compares status, headers, body, database rows and the permission
matrix. An endpoint group is done when the same requests return the same responses from both services and the rows
each side stored are the same.

Status: experimental until a hosted CI run of the proof is on the ledger (see `proof/README.md`). The proof here was
measured on one pair (the RealWorld backend, Spring Boot 2.6 with MyBatis and SQLite, 19 endpoints). It does not
cover GraphQL, uploads, streaming, background jobs or performance.

## Guardrails

- Do not change the original service. It is the reference.
- Commit `proof/PREREG.md` before any port file.
- Rebuild Spring's filters as tower layers around the router, on the raw path (`routing.01`, `routing.02`): most
  first-run differences are there, not in the controllers.
- Write Java helpers against a JDK's output, never from memory (`java.01`).
- Add no cascade, clamp, validation or `updated_at` the original does not have.

## How to work

The rewrite-anything kernel (K1 to K10) applies: the proof decides, a person decides waivers.
Don't: edit the original, a tolerance or a waiver to get a pass (K2, K4).

1. **Inventory.** The security config, the filters, each `*Api` controller, the parameter classes and their
   validators, the services, the mapper XML, the Flyway migration (`pre-port.*`).
2. **Run the original once** from its pinned commit with its own database; keep the exchanges.
3. **Scaffold**: the layers (`routing.*`), the body reader and validators (`java.*`), the schema and pool (`data.*`),
   the Dockerfile (`build.*`).
4. **Port one controller** in the original order of checks (`per-unit.*`).
5. **Compare.** `npx rewrite-anything prove api --config <config>`; `--no-probes --noise-runs 0` for a fast loop.
6. **Plant defects** one at a time and expect a finding; give every miss a reason (`proof/DEFECTS.md`).
7. **Report.** Keep the report, the board, the port log and the defect table with the port.

## Rules in this pack

Ids are short; the full id is `spring-to-axum/<id>`.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (6) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (5) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (6) |
| [mappings/build.md](mappings/build.md) | scaffold, prove | global, build | `build.*` (3) |
| [mappings/data.md](mappings/data.md) | scaffold, port, fix | data, query | `data.*` (9) |
| [mappings/java.md](mappings/java.md) | port, fix | handlers, serialization, validation | `java.*` (9) |
| [mappings/routing.md](mappings/routing.md) | scaffold, port, fix | global, routing, auth, errors | `routing.*` (9) |

## Where to run it

Run the proof in containers on a CI runner or a throw-away host, not against production: the corpus writes and
deletes. `docs/api-proofs.md` in the rewrite-anything repository describes the hosted workflow.
