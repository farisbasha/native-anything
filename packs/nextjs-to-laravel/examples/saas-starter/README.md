# Web proof: saas-starter, Next.js to Laravel (pages)

The pages of [nextjs/saas-starter](https://github.com/nextjs/saas-starter) (MIT, pinned in
`examples/api-nextjs-to-laravel/pins.env`) against its Laravel 12 + Inertia port, in the same headless Chrome, at a phone (384 x 762)
and a desktop (1280 x 900) size. The endpoints of the same port are proven by [examples/api-nextjs-to-laravel](../../../../examples/api-nextjs-to-laravel).

Numbers: [../../proof/README.md](../../proof/README.md). The states and why: [docs/nextjs-to-laravel.md](../../../../docs/nextjs-to-laravel.md).

## How it runs

- Both sides are servers (`originalServer`, `portServer`), started with the API proof's rig: PostgreSQL loaded from one seed dump, a
  Stripe test double reached as `api.stripe.com`, the original built with `next build` at start (its pricing page reads Stripe).
- `reset.sh` reloads the seed before every capture run, so the second run of the noise pair starts from the same data.
- Every state waits 1000 ms after each page load: the original's streamed pages reveal their content about 300 ms after load.
- `pageChecks.console`: a console error or uncaught exception that only the port has fails the state.

## Reproduce

```bash
npm ci && npm run build
RWA=$PWD/dist/src/cli.js packs/nextjs-to-laravel/examples/saas-starter/gate.sh /tmp/saas-web
```

Linux with Docker and Chrome. On a shared machine remove the `rwa-nlw-*` images afterwards.

## Limits

The settled first screen only: the HTML the server sends, the part below the first screen, hover, focus, scrolling and animation are
not compared. Viewports between 384 and 1280 px are not captured (planted defect W9).
