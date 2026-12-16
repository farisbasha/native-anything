---
when: phase=scaffold, mode=api
---
# API mode: scaffold

## api.scaffold.01 Run both sides in containers with their own database
- level: must
- check: G8

Write `rewrite-anything.api.json` with `old` and `new`, each with `baseUrl`, `reset` and `ready` (`path`, `timeoutMs`).
Do: two compose services on two host ports, one database each.
Don't: point both sides at one database.
Why: the database diff compares rows each side wrote.

## api.scaffold.02 Freeze time and seeds in the environment
- level: must
- check: G9

Set `env` (such as `TZ=UTC`, `SEED=1`) for both sides' start and reset commands, and use `{{runId}}` in values that must be unique.
Do: `"env": {"TZ": "UTC", "SEED": "1"}`.
Don't: let each side pick its own time zone.
Why: dates and random ids differ otherwise.

## api.scaffold.03 Configure the database, sinks and roles
- level: should
- check: review

Fill `db` with the tables to compare, `sinks` for mail and webhooks, and `roles` for the access matrix. Turn on `matrix.isolatedWrites` when the corpus depends on resources a role could delete.

## api.scaffold.04 Measure noise with OLD against OLD
- level: must
- check: G5

Run `rwa parity api --config <file>` with `noiseRuns` 1 or more: it replays the corpus on OLD again and marks what differs there as noise.
Do: read which fields the noise run marks before you lock.
Don't: lock with `--noise-runs 0`.
Why: timestamps and generated ids must show up as noise, not as findings.
