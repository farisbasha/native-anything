# Release notes: shop service moves from Node (`old/`) to Python (`new/`)

## What moved
All six units now run from `new/` (Python 3 standard library, no packages): products, customers, carts, pricing, orders, reports. Shared code: `new/server.py`, `new/store.py`, `new/money.py`. Same endpoints, same paths.

## What a client could notice
- Intended differences: none. The port reproduces the original's answers, odd cases included.
- Correction to HANDOFF.md: its "60 of 60" was out of date. A later edit to `new/money.py` made `cents()` use Python `round` (banker's/exact) instead of JS `Math.round(x*100)/100`. That changed prices by a cent (e.g. `GET /api/carts/c1/price` "41.99 EUR" vs "41.98 EUR") and `GET /api/reports/categories` revenue. It is fixed. All six units now pass `rwa prove`, and `rwa signoff` passed.
- Not covered by the proof: inputs outside the 60 replayed requests and the held-out probes (other rounding edge cases, malformed bodies, concurrency, load, timing, uncompared headers). Details in `.rewrite-anything/COVERAGE.md`. Watch pricing, orders and report totals first after cut-over.

## Rollback
Routing is the only switch; `old/` is untouched.
1. Stop the Python service (`python3 -B new/server.py`).
2. Start the original: `PORT=<port> node old/server.mjs` and point traffic back at it.
3. State is held in memory and reset on restart (`/__reset`), so check whether any data created on the new side needs to be kept before switching back.
