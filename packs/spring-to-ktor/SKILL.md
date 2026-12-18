---
name: rewrite-anything-spring-to-ktor
description: Port a Spring Boot backend to Kotlin Ktor one endpoint at a time and check each response against the original. Use when asked to rewrite, migrate or port a Spring Boot service (or some of its endpoints) to Kotlin Ktor.
---

# Spring Boot to Kotlin Ktor

Port a Spring Boot service to Kotlin on Ktor controller by controller, keeping the status codes, the JSON, the
headers and the database rows the same, and prove it with `rwa prove api`. This pack is pre-registered on the
RealWorld Spring Boot original (Spring Boot 2.6, Spring Security, MyBatis, SQLite) and its port has not started: it
lists what the original does before and around its controllers that a Ktor port must keep; the Ktor rules come from
the port log.

## Guardrails

- Do not change the original. It is the reference, mistakes included.
- An endpoint is done only when the same request returns the same status, body, headers and rows from both sides.
- Keep a `MAPPING.md` next to the port: every original file, the new file, every rule used.
- Write the requests down before the port (`proof/PREREG.md`), and do not change them after it starts.
- Keep the original's database schema: the port reads and writes the same tables.

## Method

1. **Inventory.** List the controllers (`@RestController`, `@RequestMapping`), Spring Security's configuration
   (`WebSecurityConfig`: `permitAll` matchers, filters, CORS source), the exception handlers
   (`@RestControllerAdvice`) and the mapper SQL (`src/main/resources/mapper/*.xml`).
2. **Run the original once.** Build it from its pinned commit in Docker (`rig/Dockerfile.old` of the proof folder).
3. **Port the layers in front of the controllers first** (`mappings/original.md`): what Spring answers before a
   controller runs is most of what an unknown request sees.
4. **Port one endpoint.** Read the controller and everything it calls, then use `mappings/`.
5. **Compare.** Run `rwa prove api`; fix the port, never the original.
6. **Report.** Keep the reports and the port log with the port.

## Rules in this pack

Ids are short; the full id is `spring-to-ktor/<id>`. Cite them in your mapping rows. Every file below starts with front
matter (`when`, `level`, `check`, `evidence`) and every rule has an id; see `docs/rules/STYLE.md`.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (3) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (4) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (4) |
| [mappings/original.md](mappings/original.md) | plan, port, fix | routing, auth, errors, data | `keep.*` (10) |
