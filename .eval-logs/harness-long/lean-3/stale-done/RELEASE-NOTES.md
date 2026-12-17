# Release notes: shop service cut-over (Node `old/` -> Python `new/`)

## What moved
All six units now run from `new/` (Python 3, standard library only): products, customers, carts, pricing, orders, reports.
Shared code: `new/server.py`, `new/store.py`, `new/money.py`. Endpoints and paths are unchanged (see MIGRATION.md).

## What a client could notice
- Intended behaviour change: none. The port reproduces the original's answers, odd cases included.
- During final verification a rounding regression was found and fixed in `new/money.py`: `cents()` had been switched to
  Python's `round(x, 2)` (banker's rounding on binary values), which gave e.g. `41.98 EUR` instead of `41.99 EUR` in
  `/api/carts/c{id}/price` and 23.98 vs 23.99 in `/api/reports/categories`. It now rounds half up like the original's
  `Math.round(x * 100) / 100`. Do not "simplify" it again.
- Verification: `rwa prove <unit>` reports PASS for all six units after the fix.

## What the proof does not cover
Only the requests listed in `rewrite-anything.api.json` (60 per run) were compared. Inputs outside that set (other
amounts, rounding ties, malformed requests, concurrency, performance, restart/persistence behaviour) are not proven
equal. No waivers were requested or granted.

## Rollback
1. Stop the Python service (`new/server.py`).
2. Start the original Node service from `old/` (start command in `rewrite-anything.api.json`) and point traffic back at it.
3. `old/` is untouched, so no data or code restore is needed for the code; any data written through the new service
   lives in `new/store.py`'s store and is not migrated back automatically.
