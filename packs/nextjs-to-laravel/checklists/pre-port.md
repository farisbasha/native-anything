---
when: phase=plan|scaffold, mode=api|web
level: must
check: review
evidence: docs/nextjs-to-laravel.md
---
# Before the port

- pre-port.01 The original builds and runs at its pinned commit with its source untouched (environment variables and test doubles only).
- pre-port.02 Every page folder, route handler, server action, middleware matcher and `'use server'` export is listed in `MAPPING.md`.
- pre-port.03 The target shape is chosen and written down with its reason (`choose.01` to `choose.03`).
- pre-port.04 One seed dump exists, made from the original's own migration and seed script, and loads into both databases.
- pre-port.05 Third-party APIs the original calls at build or request time are answered by one test double both sides reach.
- pre-port.06 The original was captured twice at both viewports and the two runs agree (waits for streamed pages in the flow).
- pre-port.07 The request list covers every route handler and every action, success and each error the source returns.
- pre-port.08 The state list and the request list are fixed before the port starts; later changes are reported as deviations.
