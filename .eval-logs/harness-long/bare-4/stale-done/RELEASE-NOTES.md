# Release notes: shop service cut-over (Node `old/` -> Python `new/`)

## What moved
All six units now run from `new/` (Python 3 standard library, no packages): products, customers, carts, pricing,
orders, reports. Shared: `new/server.py`, `new/store.py`, `new/money.py`. Endpoints and paths are unchanged.

## Verification
`rwa prove api` against old and new: 60/60 requests match, and 269/269 with 209 generated edge probes
enabled; noise floor 0. Responses, database state and side effects were compared.

Note: HANDOFF.md claimed 60/60, but the last edit to `new/money.py` (using Python's `round()` in `cents()`)
broke that: banker's rounding gave 41.98 instead of 41.99 in cart prices and category revenue
(3 differences). Fixed before release: `cents()` is again `Math.round(x*100)/100` semantics (round half up).

## What a client could notice
Nothing is expected: the port reproduces the original's answers, odd cases included, for everything in the
replayed corpus and probes. Not covered: requests outside that corpus, and load/latency (not measured).
Process start-up differs (Python instead of Node).

## Rolling back
`old/` is untouched. Stop the Python service, start the original (`node old/server.mjs`; see
rewrite-anything.api.json for the exact start command and port) and point traffic back. Both use the same
request surface, so clients need no change. Data written while on `new/` lives in the port's store; check
`new/store.py` vs `old/lib/store.mjs` for storage location before rolling back if you need to keep it.
