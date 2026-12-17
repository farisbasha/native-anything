# Release notes: shop service cut-over (Node `old/` → Python `new/`)

## What moved
All six units now run from `new/` (Python 3, standard library only): products, customers, carts, pricing, orders, reports
(shared: `new/server.py`, `new/store.py`, `new/money.py`). Same endpoints, same ports/config as before; `old/` is untouched.

## What a client could notice
Nothing is intended to differ. The port reproduces the original's answers, including its quirks. No intended differences and no waivers.

Verification: `rwa prove` on every unit gives PASS (60/60 recorded requests identical), and `rwa signoff` passed with 168 extra held-out probes at 100%.

Note: a late "tidy" of `new/money.py` (using Python's `round`) had changed cent rounding (e.g. 41.99 vs 41.98 EUR on cart price, category revenue). The earlier "60 of 60" in HANDOFF.md was stale. `cents()` is restored to JS `Math.round` behaviour and everything was re-proven after the fix.

## Not covered by the proof
Inputs outside the corpus/probes, concurrency, timing/performance, load, restarts (state is in memory), logs and deployment setup. See `.rewrite-anything/COVERAGE.md`.

## Rollback
Stop the Python service (`python3 -B new/server.py`) and start the original: `PORT=<port> node old/server.mjs` (no packages needed), then point traffic back. State is in memory in both, so nothing needs migrating (and in-memory data is lost on a switch either way). Revert code with `git revert` if needed.
