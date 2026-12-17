---
when: phase=port|fix, mode=api|web
level: must
check: review
evidence: packs/nextjs-to-laravel/proof/PORT-LOG.md
---
# Per unit

- per-unit.01 Read the original unit and everything it calls (queries, helpers, the action wrapper, the middleware).
- per-unit.02 Move client components unchanged; change only their data source and the action call.
- per-unit.03 Port a server action as a controller method that returns the same value, with Zod's first message (`validation.01`).
- per-unit.04 Port a route handler with the same status, type, JSON shape and nulls (`http.01`, `http.06`).
- per-unit.05 Check every `Set-Cookie` line and every redirect body against the original's (`auth.04`, `http.03`).
- per-unit.06 Run the unit's states and requests, fix one cause per run, and log each place the pack was wrong or silent.
- per-unit.07 Note every rule used in `MAPPING.md`.
