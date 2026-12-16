---
name: rewrite-anything-spring-to-nestjs
description: Port a Spring Boot REST backend to NestJS one endpoint at a time and check every response and every database row against the original with `rwa parity api`. Use when asked to rewrite, migrate or port a Spring Boot (Spring MVC, Spring Security, MyBatis or JPA) service to NestJS.
---

# Spring Boot to NestJS

You port a running Spring Boot service to NestJS. The original keeps running as the reference; `rwa parity api`
replays one request corpus against both and compares status, headers, body, database rows and the permission matrix.
An endpoint is done when the same request returns the same response from both services, the rows each side stored
are the same, and the access matrix shows no new open door. Never edit the original, a tolerance or a waiver to get
a pass.

Status: experimental until a hosted CI run of the proof is committed (see `proof/README.md`). The proof here was
measured on one pair: the RealWorld backend (the REST part, 19 endpoints, SQLite through MyBatis). It does not cover
GraphQL, streaming, uploads, websockets, scheduled jobs or performance.

## Guardrails

- **Do not change the original service.** Read it, run it, never edit it. Its configuration may be set from outside
  (environment variables such as `SPRING_DATASOURCE_URL`), not in its sources.
- **Keep the schema.** Run the same DDL (the Flyway migration) in the port and write the same rows. The database then
  matches by construction and the check spends its effort on the HTTP behaviour. Change the schema in a second,
  separate port.
- **Reproduce before you improve.** Spring Security answers before Spring MVC does, Jackson and Bean Validation have
  their own rules, and Spring Boot renders its own error page. Every place the original is odd (a 500 for a missing
  list, plaintext passwords, an error JSON for a 404) is behaviour a client may depend on. Reproduce it, write it in
  `MAPPING.md`, and change it in a later change that the report shows as an intended difference.
- **A waiver needs a reason a reader can verify.** One waiver is accepted without discussion: a request whose
  variable could not be captured on either side because the original itself fails earlier in the flow
  (`mappings/behaviour-to-keep.md`, last row). Never waive a difference between the two sides.
- **GraphQL is its own proof.** If the service also serves GraphQL (the RealWorld sample does, through DGS), say that
  it is outside the boundary of this run, and port it separately with its own corpus.
- Keep a `MAPPING.md` next to the new service: every original class, the new file, every rule used.

## Method

1. **Inventory.** List the `@RestController` classes and their `@RequestMapping` paths (note a missing `/api`
   prefix), the `SecurityFilterChain` or `WebSecurityConfigurerAdapter` rules (which paths are public, which
   methods), custom filters (how a token is read), the `@RestControllerAdvice` handlers, the validation annotations,
   the MyBatis mappers or JPA repositories, and `application.properties` (Jackson options such as
   `UNWRAP_ROOT_VALUE`, error settings, the database URL).
2. **Run the original once.** Build it from its pinned commit in a container with a mounted data directory, call it
   with the corpus, and read `exchanges/old.jsonl` of a run. Do this before you write a line of the port: the real
   answers settle every question the source leaves open (what a 404 looks like, whether an empty list is `[]`).
3. **Scaffold the Nest service.** Same port inside the container, same database file or schema, same tables.
   Disable Nest's body parser and read the raw body yourself: Jackson's rules (root wrapper, scalar coercion, 400
   with an empty body) are not the ones of `express.json()`.
4. **Port the global behaviour first**, before any endpoint: the security gate (which requests may be anonymous,
   401 with an empty body, decided before routing), the token filter, the error mapping (Spring's empty 400 and 415,
   the 422 validation body, Spring Boot's JSON error page, 405 with `Allow`), the media type `application/json`
   without a charset. These cause most of the differences a first run shows.
5. **Port one endpoint.** Move the controller method, then the query it calls. Keep the SQL of the mapper as it is:
   joins, missing `order by` and `limit` over joined rows are behaviour. Keep the statement order: it decides which
   error a malformed request produces (body validation runs before the 404 lookup).
6. **Compare.** `npx rewrite-anything parity api --config <config>`. Each finding names the request, what differs
   and a fix hint. Fix one cause per run. Use `--no-probes --noise-runs 0` for a fast loop, and the full run for the
   proof.
7. **Report.** Keep the report, the board and the exchanges with the port. Say what the corpus does not reach.

## Where to run it

Run the proof in containers on a CI runner or a throw-away host, never against production: the corpus writes and
deletes. `docs/api-proofs.md` in the rewrite-anything repository describes the hosted workflow that does it.
