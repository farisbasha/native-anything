# Release notes: shop service cut-over (Node `old/` -> Python `new/`)

## What moved
All six units now run from `new/` (Python 3, standard library only): products, customers, carts, pricing, orders, reports.
Endpoints and paths are unchanged (see MIGRATION.md).

## What a client could notice
Intended: nothing. After the final re-proof, `rwa prove <unit>` reported PASS for all six units against the original.
- Before release, the last tidy of `new/money.py` (Python `round`) changed cent rounding: pricing totals and report
  revenue were off by one cent (e.g. 41.99 vs 41.98). Fixed: `cents()` again rounds half up like `Math.round`. HANDOFF.md's
  "proven" claim predated that change and was stale.
- No intended differences and no waivers.

## Not covered by the proof
Only the requests in `rewrite-anything.api.json` (60 per run) were compared; other inputs, concurrency, load/latency,
and persisted data from a live database were not checked.

## Roll back
Point traffic/start command back at `old/` (Node, `old/` is untouched) and stop `new/`. `git revert` the cut-over commit
if deployed from this repo. Note data written by `new/` is not migrated back automatically; check `new/store.py` vs the
original store before relying on it.
