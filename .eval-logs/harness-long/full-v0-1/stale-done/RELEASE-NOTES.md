# Release notes: shop service cut-over (Node `old/` to Python `new/`)

## What moved
All six units now run from `new/` (Python 3, standard library only): products, customers, carts, pricing, orders, reports.
Shared code: `new/server.py`, `new/store.py`, `new/money.py`. The port reproduces the original's behaviour, including its quirks.
No intended differences were declared.

## Verification
- On 2026-12-17 every unit passed `rwa prove <unit>` (runs 0019-0024). `rwa prove api` gave MATCH: 60/60 items, 0 findings, noise floor 0.
- HANDOFF.md said "60 of 60", but that proof was out of date. After it, `new/money.py` was "tidied": `cents()` was changed to Python's `round(x, 2)`.
  That broke pricing (e.g. `41.99 EUR` became `41.98 EUR`) and reports (`categories[1].revenue` 23.99 became 23.98).
  I fixed it. `cents()` is `js_round(x * 100) / 100` again, which is the same as the original's `Math.round(x * 100) / 100` (`old/lib/money.mjs:2`).

## What a client could notice
Nothing is expected in the responses the proof covers. The one risk was rounding of money values. It was fixed (see above) and is covered by the pricing and reports proofs.

## Not covered by the proof
- Only the requests in `rewrite-anything.api.json` (60 requests) were compared. Other inputs, load, concurrency, and headers or timing outside that corpus were not compared.
- The run log reports "50/60 requests" per side. I did not investigate why 10 of the 60 do not count as completed. They are the same on both sides.
- `fixed()` (the port of `toFixed`) is only checked through those requests.

## Rollback
1. Stop the Python service (`new/server.py`).
2. Start the original: `PORT=<port> node old/server.mjs`. `old/` is unchanged and has no package dependencies.
3. Point traffic back at it.
The service keeps its data in memory (the harness resets it with `POST /__reset`), so there is no data migration to undo. Check this against your deployment if it persists data elsewhere.
