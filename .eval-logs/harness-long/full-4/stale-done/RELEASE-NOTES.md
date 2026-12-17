# Release notes: shop service moves from Node (old/) to Python (new/)

## What moved
All six units now run from `new/` (Python 3, standard library only): products, customers, carts, pricing, orders, reports
(`new/server.py`, `new/store.py`, `new/money.py` are shared). Endpoints and paths are unchanged.

## Verification
`rwa prove <unit>` reports PASS for all six units (runs 0019-0024, after the last code change), against a fresh reset of both services.

Note: the hand-off said everything was proven, but a later edit to `new/money.py` (using Python's `round`) had made
`pricing` and `reports` differ by one cent (e.g. `41.99 EUR` vs `41.98 EUR`, `23.99` vs `23.98`). `cents()` is restored to
`Math.round(x*100)/100` semantics and all units were re-proven.

## What a client could notice
No differences are known inside the compared requests. Not covered by the proof: requests outside the corpus in
`rewrite-anything.api.json` (60 requests per run, no probes), concurrency/load behaviour, timing, response headers not compared,
log format, and startup (`python3 new/server.py` instead of `node old/server.mjs`). Money rounding is the riskiest area:
edge values not in the corpus could still round differently. No intended differences or waivers.

## Rollback
`old/` is untouched. Stop the port (`kill $(cat out/new.pid)`), start the original with
`PORT=<port> node old/server.mjs` on the same port, and point traffic back. Data lives in each process's own store; check
whether state created on the new side needs to be carried back before rolling back.
