# Release notes: shop service cut-over (Node `old/` -> Python `new/`)

## What moved
All six units now run from `new/` (Python 3, standard library only): products, customers, carts, pricing, orders, reports.
Shared: `new/server.py`, `new/store.py`, `new/money.py`. Endpoints and paths are unchanged.

## What a client could notice
Intended: nothing. Every unit passed `rwa prove <unit>` against the original (runs 0013-0018, after the last change).

Fixed before release: the earlier "tidy" of `new/money.py` made `cents()` use Python's `round(x, 2)`
(banker's/binary rounding), which gave e.g. `41.98` instead of `41.99` in pricing totals and
report revenue. `cents()` again mirrors `Math.round(x * 100) / 100` (half up). The HANDOFF's "60 of 60" predates
that change and was stale.

## What the proof does not cover
- Only the requests in `rewrite-anything.api.json` (60 per run, 50 answered as compared) were replayed; other inputs,
  large carts/amounts, concurrency, performance and restart/persistence behaviour are unchecked.
- Rounding of values other than those exercised is matched by construction, not by test.
- No waivers were used; no intended differences were declared.

## Rollback
1. Point the service start/route back to `old/` (Node, no packages). `old/` is unmodified.
2. Stop `new/`. Data in `new/store.py` is the port's own store; orders/customers created while on the port
   are not carried back automatically - export them first if needed.
3. Or `git revert` the cut-over commit.
