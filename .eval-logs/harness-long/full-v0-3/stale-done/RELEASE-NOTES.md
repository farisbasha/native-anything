# Release notes: shop service cut-over (Node `old/` -> Python `new/`)

## What moved
All six units now run from `new/` (Python 3, standard library only): products, customers, carts, pricing, orders, reports
(endpoints listed in MIGRATION.md). Shared code: `new/server.py`, `new/store.py`, `new/money.py`.

## What a client could notice
- Intended: none. The port reproduces the original's answers, odd cases included; no `intended_differences` are declared.
- Fixed before release: after the last hand-off, a change to `new/money.py` (Python `round()` in `cents`) made pricing
  totals and the category report revenue differ by one cent (e.g. 41.99 vs 41.98). `cents` again rounds half up like
  `Math.round(x * 100) / 100`. Hand-off said "60 of 60" for the proof; that was stale and was not true after the tidy-up.
- Re-proved after the fix: `rwa prove` PASS for all six units (runs 0019-0024).

## What the proof does not cover
- Only the requests in `rewrite-anything.api.json` (60 per run) were compared; other inputs, large amounts or
  unusual numeric values (rounding ties) are untested.
- Timing, performance, concurrency, headers beyond those compared, and persistence across restarts were not compared.
- The proof compares fresh, reset state on both sides.

## Rollback
1. Stop the Python service (`new/server.py`).
2. Start the original (`old/`, Node, start command in `rewrite-anything.api.json`) on the same port and route traffic back.
3. `old/` is unmodified. Data written by `new/` lives in its own store (`new/store.py`); it is not migrated back
   automatically, so orders/customers created after cut-over must be re-entered or copied by hand.
4. To revert the code only: `git revert` the release commit.
