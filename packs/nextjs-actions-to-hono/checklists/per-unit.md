---
when: phase=port|fix, mode=api
level: should
check: review
evidence: examples/api-nextjs-actions-to-hono/nextjs-actions-vs-hono.api.json
---
# Per action

- per-unit.01 Read the action and the models it calls
- per-unit.02 Copy zod schemas, models and Prisma calls verbatim; change only the glue
- per-unit.03 Probe with `curl`: success, failed validation, no cookie, bad cookie, another user's id
- per-unit.04 Keep the `{ success, error, data }` answer and HTTP 200 on failure
- per-unit.05 Add the success, the validation failure and the other-user call to the corpus
- per-unit.06 Run `rwa prove api` and fix one cause per loop
- per-unit.07 Keep odd behaviour as it is and list it in `old-behaviour-kept.md`
