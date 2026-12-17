---
when: mode=api
level: should
check: review
---
# API mode

A unit is an endpoint group. `rwa next` says which step you are in; the kernel (K1 to K10) and the gates decide.
When a difference is real and the port cannot remove it, run `rwa waiver propose` (K4) or `rwa block` (K9).

## Discover and plan
- api.discover.01 Take the corpus from the project's own collection, OpenAPI file or tests, and quote the file.
- api.discover.02 Quote the body parser, CORS, trailing slashes, the 404 handler and the error handler.
- api.discover.03 Name the auth scheme, the roles and every external call (mail, queues, webhooks, storage).
- api.plan.01 One unit per handler file, with `"proof": {"items": ["<group>/*"]}`.
- api.plan.02 Port the global behaviour (parsers, error and 404 handlers) as the first unit.

## Scaffold
- api.scaffold.01 Give `old` and `new` in `rewrite-anything.api.json` each a `baseUrl`, `reset` and `ready`, one database each.
- api.scaffold.02 Set the same `env` (`TZ=UTC`, `SEED=1`) for both sides.
- api.scaffold.04 Lock with noise runs on: generated ids and timestamps then show as noise, not findings.

## Port, prove, fix
- api.prove.01 While fixing, `rwa prove api --no-probes --noise-runs 0` is fast. Only `rwa prove <unit>` counts.
- api.prove.03 Let `rwa prove` reset both sides; never prove against a port started on old data.
- api.prove.04 A `permission:` finding means the port opens or closes a door the original did not.
- api.fix.01 Fix a status difference before the body differences of the same request.
- api.fix.02 Read the original's handler line that explains a finding before you change the port.
- api.fix.03 Keep the order of validation, auth and lookup: it decides which error a bad request gets.
- api.fix.04 `rwa prove` restarts the port; a process you started by hand may still run old code.
- api.fix.05 Reproduce the original's lax behaviour; a stricter port is an intended difference (K6).

## Sign-off
- api.signoff.01 `rwa signoff` replays held-out probes; report the held-out score next to the visible one.
- api.signoff.02 In COVERAGE.md, name the requests, roles and side effects the corpus did not reach.
