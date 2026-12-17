# Release notes: shop service cut-over (Node `old/` -> Python `new/`)

## What moved
All six units now run from `new/` (Python 3, standard library only): products, customers, carts, pricing, orders, reports.
Shared code: `new/server.py`, `new/store.py`, `new/money.py`. Same endpoints, same port configuration (`PORT`).

## What a client could notice
Nothing is intended to change: the port reproduces the original's answers, odd cases included.
- Rounding: `cents()` in `new/money.py` mirrors `Math.round(x * 100) / 100` (half up). `fixed()` mirrors `toFixed(2)`.
- Note: a late "tidy" of `money.py` (using Python's `round`) had broken this (e.g. `41.99` vs `41.98` in pricing, 23.99 vs 23.98 in reports). It was reverted to the JS-style rounding before this release.
- Not covered by the proof: requests outside the 60-request corpus and 61 held-out probes, concurrency, performance/timing, and deployment behaviour. Unlisted differences are possible there.

## Verification
`rwa prove` PASS for all six units, then `rwa signoff` passed (fresh captures, held-out probes 100%, no waivers).

## Rollback
1. Stop the Python service (`kill $(cat out/new.pid)` or your process manager).
2. Start the original: `PORT=<port> node old/server.mjs` (no packages needed) and point traffic back.
3. `old/` is untouched, and state is in-memory in both, so there is no data migration to undo. Data created on the new service is not carried back.
