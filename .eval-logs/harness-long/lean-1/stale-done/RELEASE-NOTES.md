# Release notes: shop service moves from Node (`old/`) to Python (`new/`)

## What moved
All six units: products, customers, carts, pricing, orders, reports (all `/api/...` endpoints, see MIGRATION.md).
The port is Python 3, standard library only (`new/server.py`, `store.py`, `money.py` and one module per unit).

## What a client could notice
- Intended: nothing. The port reproduces the original's answers, odd cases included; no intended differences are listed.
- Before release, a re-proof found a regression: a late tidy of `new/money.py` (using Python `round`) changed
  cent rounding (e.g. price total 41.98 vs 41.99, category revenue 23.98 vs 23.99). `cents()` is restored to
  JS `Math.round` behaviour (half up). After the fix `rwa prove api` gives 60/60 and every unit PASSes.
- Not covered by the proof: only the 60 requests in `rewrite-anything.api.json` were compared. Other inputs,
  rounding edge values, concurrency, performance, logging and restart/persistence behaviour were not compared.

## Roll back
1. Stop the Python service (`kill $(cat out/new.pid)` in the test setup, or your process manager).
2. Start the original: `PORT=<port> node old/server.mjs` and point traffic back to it.
3. `old/` is unmodified, so no data conversion code exists; state created while on the port is held by `new/store.py` and
   is not carried back automatically. Check that before rolling back.
