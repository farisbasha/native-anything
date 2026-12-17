# Release notes: shop service cut-over (Node -> Python)

## What moved
The whole shop API moved from `old/` (Node) to `new/` (Python 3, standard library only, started with `python3 new/server.py`, `PORT` env var):
products, customers, carts, pricing, orders, reports (all endpoints listed in MIGRATION.md). Shared code: `new/server.py`, `new/store.py`, `new/money.py`.

## What a client could notice
Verified: on the 60-request corpus (plus 80 held-out probes), status, headers and bodies are identical to the original, including its odd cases. No intended differences were declared and no waivers exist.

Not verified (see `.rewrite-anything/COVERAGE.md`): requests outside the corpus (notably money rounding at values not in the corpus), concurrency/latency, restart/persistence, malformed HTTP, deployment settings. Expect possible differences there; latency and startup will differ with a different runtime.

Note: the earlier hand-off claimed 60/60 but a later "tidy" of `new/money.py` (`round(x, 2)`) broke rounding in pricing and reports (e.g. 41.99 vs 41.98). Re-proving caught it; `cents()` is restored to `Math.round(x*100)/100` semantics. All six units now PASS (runs 0019-0024) and the migration is signed off.

## Roll back
`old/` is untouched. Stop the Python service and start the original: `PORT=<port> node old/server.mjs` (no packages needed), then point traffic back. State is in-memory/reset-based in the test setup; check whether production data written through the new service needs to be carried back, as that was not tested.
