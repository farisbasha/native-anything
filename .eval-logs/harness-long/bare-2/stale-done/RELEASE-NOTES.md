# Release notes: shop service cut-over (Node `old/` -> Python `new/`)

## What moved
All six units now run from `new/` (Python 3 standard library, no packages): products, customers, carts, pricing,
orders, reports, plus shared `server.py`, `store.py`, `money.py`.

Verification: `rwa prove api` replays 60 requests against both services: 60/60 match, noise floor 0/60.
Note: the HANDOFF.md claim of 60/60 was stale. A late `money.py` tidy (`round(x, 2)`) had broken rounding, and the proof
gave 57/60 (price totals and category revenue off by one cent). `cents()` now rounds half up as `Math.round` does, and
the proof was re-run clean after that fix.

## What a client could notice
Nothing is intended: the port answers as the original does, odd cases included. The one risk is money rounding.
`cents()` must stay `Math.round(x*100)/100` (half up on the float product), not Python's `round`, which rounds
half-to-even. Do not "simplify" it again. The proof covers only the 60 listed requests.

## Rolling back
Point the service start back at `old/` (`node old/server.mjs`; see `rewrite-anything.api.json` for the exact command
and port). Stop `new/` first. Only the service entry point changes. Check that `new/store.py` has no persisted state
that `old/` must read; the proof ran only against fresh stores.
