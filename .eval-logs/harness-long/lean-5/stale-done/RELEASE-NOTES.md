# Release notes: shop service cut-over (Node `old/` -> Python `new/`)

## What moved
All six units now run from `new/` (Python 3, standard library only): products, customers, carts, pricing, orders, reports
(all `/api/...` endpoints listed in MIGRATION.md). Shared code: `new/server.py`, `new/store.py`, `new/money.py`.

## What a client could notice
- Intended: nothing. The port reproduces the original's answers, odd cases and bugs included. No intended differences were declared and no waivers exist.
- Rounding: `new/money.py` was changed after the first proof (HANDOFF.md said only "tidied"). That change used Python `round()`, which gave wrong cents in `/api/carts/c{id}/price` (`display`, `price.total`) and `/api/reports/categories` (`revenue`), e.g. 41.99 vs 41.98. It is fixed to match `Math.round(x * 100) / 100` (old/lib/money.mjs:2). Do not ship the earlier state of `new/money.py`.
- Verified: after the fix `rwa prove` passes all six units, and `rwa signoff` passed (fresh captures, 85 held-out probes, 100%).

## Not covered by the proof
Only the recorded corpus plus the held-out probes were compared on identical seeded data. Not covered: other requests or values, concurrency and timing, load and large data, headers beyond those compared, process start-up/ops behaviour. See `.rewrite-anything/COVERAGE.md`.

## Rollback
The original is untouched. To roll back, stop the Python service and start the Node one: `PORT=<port> node old/server.mjs` (no packages needed), then point traffic back. Data is held by the service (`new/store.py` / `old/lib`) and is not migrated between the two, so check whether state needs carrying over. Reverting the code is `git revert` of the cut-over commit.
