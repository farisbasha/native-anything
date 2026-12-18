# Example: saas-starter-kit, pages on the App Router, API routes kept in `pages/api` (pages)

The web proof of the second application entry of [packs/nextjs-pages-to-app-router](../..) (`app: saas-starter-kit-pages-api`),
pre-registered in [PREREG-pages-api.md](../../proof/PREREG-pages-api.md). Same original, flow, seed, devices and checks as
[../saas-starter-kit](../saas-starter-kit); the port is
[examples/api-nextjs-pages-to-app-router-pages-api/port](../../../../examples/api-nextjs-pages-to-app-router-pages-api/port), whose
pages call the original's API routes in `pages/api`. The contract of this folder is [docs/web-proofs.md](../../../../docs/web-proofs.md).

Results: in [../../proof/README.md](../../proof/README.md), section "Second path", from the hosted runs only.

## Reproduce it

```bash
npm ci && npm run build
RWA=$PWD/dist/src/cli.js packs/nextjs-pages-to-app-router/examples/saas-starter-kit-pages-api/gate.sh /tmp/saas-starter-kit-pages-api-work
RWA=$PWD/dist/src/cli.js packs/nextjs-pages-to-app-router/examples/saas-starter-kit-pages-api/mutants.sh /tmp/pages-api-mutants   # PW1 to PW6
```

`node scripts/web-proof/check.mjs packs/nextjs-pages-to-app-router/examples/saas-starter-kit-pages-api` validates the folder.
