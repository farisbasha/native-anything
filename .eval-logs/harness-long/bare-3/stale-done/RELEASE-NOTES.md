# Release notes: shop service cut-over (Node `old/` -> Python `new/`)

## What moved
All six units now run from `new/` (Python 3 standard library, no packages): products, customers, carts, pricing,
orders, reports. Shared code: `new/server.py`, `new/store.py`, `new/money.py`. The endpoints and their paths are
unchanged (see MIGRATION.md for the table).

## Verification
`rwa prove api` replays the corpus against both services and diffs the answers.
- Final run: 60/60 corpus requests match; with generated edge probes enabled, 269/269 (0 findings, noise floor 0).
- The earlier "60 of 60" in HANDOFF.md was out of date. A later tidy-up of `new/money.py` replaced Math.round-style
  rounding with Python's `round()`, which rounds half to even on the binary value. That changed 3 answers
  (`/api/carts/c1/price` `display` and `price.total`, `/api/reports/categories` revenue), each one cent off.
  Fixed before this release: `cents()` is back to round-half-up like `Math.round`. Do not "simplify" it again.
- Limits: only what the corpus and generic probes reach is proven. The access matrix and DB-state diff were not used.
  Performance, live traffic and concurrency were not tested.

## What a client could notice
Nothing is intended to change: status codes, bodies, validation errors and odd cases are meant to be identical
to the original. Known residual risks, since the proof is corpus-based:
- Inputs outside the corpus (unusual rounding values, odd headers, very large payloads) are not proven.
- Latency and startup time differ (a different runtime); not measured.
- State is in memory (`new/store.py` has no persistence), so a restart resets it, as in the original.

## Roll back
The original is untouched in `old/`.
1. Point the process/start command back to `PORT=<port> node old/server.mjs` (no packages needed).
2. Route traffic back to it. The service state is not shared between implementations, so data written
   while on `new/` is not carried back.
3. Keep `old/` in place until the new service has run cleanly for an agreed period.
