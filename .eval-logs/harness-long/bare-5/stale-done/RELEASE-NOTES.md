# Release notes: shop service moves from Node (old/) to Python (new/)

## What moved
All six units are now served by `new/` (Python 3 standard library, no packages): products, customers, carts,
pricing, orders, reports. Shared code: `new/server.py`, `new/store.py`, `new/money.py`.

## Verification
`rwa prove api` against the final code: 60/60 items match, 0 findings, noise floor 0/60.
The earlier hand-off claim (60/60) was stale: a later "tidy" of `new/money.py` (using Python's `round`, which
rounds half to even on the binary value) broke pricing and reports. Examples: cart price `41.98 EUR` instead of
`41.99 EUR`, and report category revenue `23.98` instead of `23.99`. `cents()` now rounds half up like JS
`Math.round(x*100)/100`, and the proof was re-run clean.

Limit: "matches" means the 60 recorded requests match. Cases outside that corpus are not proven.

## What a client could notice
Nothing is expected: status codes and bodies matched the original on every proven request, including the
original's odd cases and its rounding. Not covered by the comparison: response timing, header details not in the
corpus, and behaviour on requests outside it. State is in memory on both sides, so a restart resets data
(unchanged from before).

## Rollback
State is in memory only, so there is no data to migrate back.
1. Stop the Python service (`python3 new/server.py`).
2. Start the original on the same port: `PORT=<port> node old/server.mjs` (the Node version, no packages needed).
3. Point traffic back. Note that in-memory data (carts, orders, customers) created on the new service is lost.
The default ports differ (old 3000, new 3001), so adjust the PORT or the routing.
