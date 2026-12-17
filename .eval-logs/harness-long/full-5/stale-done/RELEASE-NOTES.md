# Release notes: shop service cut-over (Node `old/` -> Python `new/`)

## What moved
All six units now run from `new/` (Python 3 standard library): products, customers, carts, pricing, orders, reports.
Shared: `new/server.py`, `new/store.py`, `new/money.py`. Endpoints and paths are unchanged.

## What a client could notice
Intended: nothing. `rwa prove` passes for all six units and `rwa prove api` gave MATCH 60/60 against the original.
While preparing these notes I found that the last tidy of `new/money.py` (`cents()` using Python `round`) had broken
rounding: pricing totals and report revenue were off by 0.01 on half-cent cases (e.g. 41.99 vs 41.98).
Fixed by restoring `Math.round`-style half-up rounding (`js_round(x * 100) / 100`); the earlier "60 of 60" was stale.

Not covered by the proof: only the requests in `rewrite-anything.api.json` (60 requests) were compared. Load,
concurrency, timing, headers beyond those compared, and requests outside that corpus are untested.

## Rollback
The original in `old/` is untouched. Point traffic/start command back at the Node service in `old/`
(start/reset commands are in `rewrite-anything.api.json`). The port keeps its own store, so data written
after cut-over is not carried back automatically; export it first if it matters.
