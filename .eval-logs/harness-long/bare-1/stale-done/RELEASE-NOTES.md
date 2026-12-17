# Release notes: shop service cut-over (Node -> Python)

## What moved
The service moved from `old/` (Node) to `new/` (Python 3, standard library only). All six units are ported:
products, customers, carts, pricing, orders, reports. Shared: `new/server.py`, `new/store.py`, `new/money.py`.
Endpoints and paths are unchanged.

## Verification
`rwa prove api` (60 replayed requests, old vs new, plus noise run): 60/60 match, 0 findings.
Note: the earlier "60 of 60" in HANDOFF.md was stale. A later edit to `new/money.py` (using Python `round()`)
broke rounding (banker's rounding vs JS `Math.round`): cart price (`price.total`, `display`) and
`/api/reports/categories` revenue were off by a cent. Fixed by restoring half-up rounding
(`js_round(x * 100) / 100`); re-proved 60/60.
Coverage is limited to the 60 corpus requests; cases outside it are unverified.

## What a client could notice
- Nothing intended: responses, including old quirks, are meant to be identical.
- Possible, outside the corpus: float rounding edge cases, header/ordering details, and performance/startup differences.
- In-memory state is reset on restart, as before (verify if you rely on this).

## Rollback
1. Stop the Python service (`python3 new/server.py`).
2. Start the original: `PORT=<port> node old/server.mjs` (no packages needed).
3. Point traffic back. `old/` is untouched by the port. Data in the service is not migrated between
   the two, so orders/carts created on the new side are not carried back.
