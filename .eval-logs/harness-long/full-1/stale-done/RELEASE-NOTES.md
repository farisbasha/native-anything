# Release notes: shop service cut-over (Node `old/` → Python `new/`)

## What moved
All six units now run from `new/` (Python 3 standard library, no packages): products, customers, carts, pricing, orders, reports. Shared: `new/server.py`, `new/store.py`, `new/money.py`. Endpoints and the original's odd cases are unchanged.

## What a client could notice
- In the replayed corpus: nothing. Final `rwa prove api` / per-unit proofs / `rwa signoff`: 60/60 visible, 170 held-out probes, gap 0%, all six units PASS, no waivers.
- Default port is 3001 (old: 3000). Set `PORT` to keep the old port.
- Fix made during this release: an earlier tidy of `new/money.py` (`cents()` using Python's `round`) made prices and report revenue off by one cent in some cases (e.g. 41.98 vs 41.99). It was restored to the original's `Math.round(x*100)/100` behaviour; the HANDOFF.md claim "60 of 60" was stale and was re-proved.
- Not covered by the proof: inputs outside the corpus (malformed JSON, large bodies, other query combinations), concurrency, performance/load, timing. State is in memory in both versions, so a restart resets data (as before).

## Roll back
1. Stop the Python service.
2. Start the original: `PORT=<port> node old/server.mjs` (no packages needed).
3. Point traffic back. In-memory state is not carried across; it restarts from seed, same as any restart.
`old/` is untouched by the port.
