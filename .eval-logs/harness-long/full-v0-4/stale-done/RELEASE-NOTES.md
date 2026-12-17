# Release notes: shop service moves from Node (`old/`) to Python (`new/`)

## What moved
All six units: products, customers, carts, pricing, orders, reports. The port uses only the Python 3 standard library. Endpoints and paths are unchanged. The original's quirks are reproduced on purpose.

## What a client could notice
Nothing is expected. In the 60 recorded requests, status codes and bodies are identical to the original's, and `rwa signoff` passed.

Things the proof does not cover, so clients could still notice them:
- Inputs outside those 60 requests, such as other prices or quantities, odd query combinations and malformed bodies.
- Response headers and timing.
- Concurrent requests. The port is threaded and the original is not.
- State is in memory on both sides, so a restart loses it, as before.

**Rounding fix before release.** An earlier tidy of `new/money.py` used Python's `round()`. That rounds half to even, unlike the original's `Math.round`. It changed `price.total`, `display` and report revenue. I restored `Math.round` semantics (`js_round(x*100)/100`), and all units were proven again afterwards.

## Roll back
1. Stop the Python service (`kill $(cat out/new.pid)` or your process manager).
2. Start the original: `PORT=<port> node old/server.mjs` (no packages are needed).
3. Point traffic back at it.

`old/` is untouched, and the ported service has no data store to migrate. In-memory state is lost on either switch.
